---
title: 'Transactional Outbox and Relay'
description: 'How the transactional outbox turns a dual write into one atomic local database commit plus a background relay. Compares polling publisher vs transaction log tailing (CDC), explains at-least-once delivery, and shows how a 40-team platform standardizes the contract.'
summary: 'The transactional outbox saves business state and an outgoing event row in one local database transaction, then uses a separate relay to publish it to the broker. This article compares polling publishers against log tailing (CDC), explains why delivery is at-least-once, and outlines how to standardize the pattern across teams.'
pubDate: '2026-12-23T13:00:00+01:00'
section: system-design
topic: sd05
draft: false
---

The **transactional outbox** pattern keeps a service's database and its message broker in sync without distributed transactions. Instead of calling the broker during a request, the service writes the business change and the outgoing event to the same database in one local transaction. A separate process called a **relay** then reads committed outbox rows and sends them to the broker.

In [SD04](/system-design/sd04-dual-write-problem/), Securities Order Intake hit the dual-write problem. Saving a new order in Postgres and sending `OrderAccepted` to Kafka are two separate network writes. A crash or rollback between them leaves either a saved order with no event, or a phantom event for an order that never existed. The transactional outbox closes that gap with one local commit and one background handoff.

## One local transaction instead of two remote writes

With an outbox, Order Intake never calls Kafka on the request path. When a buy order arrives, the service opens one Postgres transaction. It saves the order in `orders` and saves an `OrderAccepted` row in `outbox_events` in the same database:

```java
@Transactional
public OrderId acceptOrder(PlaceOrderCommand cmd) {
    Order order = orderRepository.save(Order.accepted(cmd));

    outboxRepository.save(new OutboxEvent(
        UUID.randomUUID(),          // event_id
        order.id().toString(),      // aggregate_id (partition key)
        "OrderAccepted",            // event_type
        serializer.toJson(order)    // payload
    ));

    return order.id();
}
```

Because both inserts share one local transaction, Postgres makes them atomic. If the commit succeeds, both the order and the event row are safe on disk. If it rolls back, neither row exists and nothing can leak to Kafka. Request times stay steady too, because no slow broker call sits inside the transaction holding locks open.

Each outbox row needs only a small contract: a unique `event_id`, an `aggregate_id` (the order ID, used as the broker partition key to keep per-order events in order), an `event_type`, the `payload`, and a timestamp. Table-level SQL details — indexing, lock-free batch reads with `FOR UPDATE SKIP LOCKED`, partitioning, and cleanup of sent rows — live on the **Database** channel rather than here.

```mermaid
flowchart TD
  Intake["Order Intake"] --> TX
  subgraph TX["Single Postgres Transaction"]
    O["INSERT INTO orders"]
    OB["INSERT INTO outbox_events<br/>(OrderAccepted)"]
  end
  TX -->|"committed rows / WAL"| Relay["Message Relay<br/>(polling or log tailing)"]
  Relay -->|"at-least-once"| Kafka["Kafka: orders.events"]
```

## How the relay publishes: polling vs log tailing

Saving the outbox row is only half the job. A background **message relay** must forward committed rows from Postgres to Kafka or Amazon SNS. Teams pick between two relay designs.

A **polling publisher** is a background worker that runs a simple loop. It queries unsent rows from `outbox_events`, sends them to the broker, and marks them sent (or deletes them). It works with any SQL database and any broker, and most teams can build and debug it fast. The trade-offs show up as traffic grows. Fast polling adds steady read and write load to the primary database. Slow polling adds delay. Running several workers at once also takes care so two workers do not send one order's events out of order.

**Transaction log tailing** (Change Data Capture, or CDC) reads the database commit log instead of querying tables. On Postgres, a tool like Debezium reads the Write-Ahead Log (WAL). Its Outbox Event Router maps each committed insert on `outbox_events` straight to Kafka, keyed by `aggregate_id`. Events arrive in tens of milliseconds, query load on the primary database stays near zero, and events follow commit order naturally. The trade-off is extra moving parts: CDC is tied to the database engine and adds Kafka Connect, replication slots, and WAL disk alerts to your ops work.

| Dimension | Polling publisher | Transaction log tailing (CDC) |
|---|---|---|
| Delivery delay | Equal to poll interval (often 100 ms–5 s) | Near real-time (tens of milliseconds) |
| Primary DB load | Extra select and update/delete queries | Near zero query load; reads commit log |
| Ops setup | Low; runs as a normal app worker | Higher; needs CDC connector and slot alerts |
| Ordering & DB fit | Works on any SQL DB; multi-worker order needs care | Commit-order native; engine-specific (WAL, binlog) |

For a low-volume service sending a few dozen events per second to SNS or Kafka, a polling publisher is a smart first choice. For high-volume services like Securities Order Intake where low delay and strict commit order matter, log tailing with Debezium pays back its setup cost fast.

## What the relay actually guarantees: at-least-once delivery

The outbox fixes lost events and phantom events, but it does **not** give you exactly-once delivery. Look at what happens if the relay crashes mid-step:

1. The relay reads `OrderAccepted` for order `ORD-4821` from the outbox or WAL.
2. The relay sends `OrderAccepted` to Kafka, and Kafka confirms receipt.
3. The relay crashes before marking the row sent or saving its WAL offset.
4. On restart, the relay reads that same row again and sends a second copy of `OrderAccepted`.

An outbox plus relay therefore gives you **at-least-once delivery**. Every committed order reaches Kafka, and rolled-back orders never appear, yet downstream services will still see rare repeats. Putting the outbox `event_id` in the message headers lets consumers spot and ignore duplicates. We cover delivery guarantees and partition order in **SD06**, and idempotent consumers in **SD07**.

```stepwalk
sd05-relay-at-least-once
```

## Standardizing the outbox across 40 teams

If forty product teams each invent their own outbox table and relay script, operations break down fast. A platform team avoids that mess by turning the outbox into a paved road:

- **One shared outbox contract:** every service uses the same column names and header fields (`event_id`, `aggregate_id`, `event_type`, `trace_id`, `payload`), so shared tools work everywhere.
- **Two clear relay paths:** offer one managed Debezium Outbox Event Router template for Kafka services, plus a small polling starter for low-volume queue services that do not need CDC.
- **Default safety alerts:** wire up outbox lag alerts and cleanup rules from day one, so a stuck relay never fills database disk space or blocks WAL cleanup.

## Recap

- The **transactional outbox** saves business state and the event row in one local database commit, removing dual-write gaps without 2PC.
- A **polling publisher** runs on any SQL database with low setup, but adds database load and poll-interval delay.
- **Transaction log tailing (CDC)** reads the commit log (such as Postgres WAL via Debezium) for low delay and commit order, at the cost of extra connector ops.
- Because a relay can crash after sending and before saving its offset, delivery is **at-least-once** — consumers still need idempotency (SD06–SD07).
- Across 40+ teams, standardize one outbox contract, one or two managed relay paths, and lag alerts; keep SQL table mechanics (locking, indexing, cleanup) on the Database channel.

## Sources

- microservices.io (Chris Richardson), "Pattern: Transactional outbox": https://microservices.io/patterns/data/transactional-outbox.html
- microservices.io (Chris Richardson), "Pattern: Polling publisher": https://microservices.io/patterns/data/polling-publisher.html
- microservices.io (Chris Richardson), "Pattern: Transaction log tailing": https://microservices.io/patterns/data/transaction-log-tailing.html
- Debezium Documentation, "Outbox Event Router": https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
- Debezium blog (Gunnar Morling), "Reliable Microservices Data Exchange With the Outbox Pattern": https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/
- AWS Prescriptive Guidance, "Transactional outbox pattern": https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html
