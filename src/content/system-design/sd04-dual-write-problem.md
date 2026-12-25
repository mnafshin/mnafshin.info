---
title: 'Publishing After Commit and the Dual-Write Problem'
description: 'Writing to a database and a message broker in one request cannot be atomic. Why publishing after commit loses events, why publishing before commit creates phantom events, why 2PC is avoided, and how the transactional outbox points the way out.'
summary: 'A database and a message broker do not share one transaction, so writing to both in one request can leave them out of sync. This article explains the failure modes of dual writes, why teams avoid 2PC, and why the fix starts with one atomic database write.'
pubDate: '2026-12-23T12:00:00+01:00'
section: system-design
topic: sd04
draft: false
---

The **dual-write problem** happens when one request must update two separate systems — most often a service's own database and a message broker. Because the two systems do not share one transaction, the pair of writes is not **atomic**. They do not have to both succeed or both fail. If one write lands and the other fails, the two systems disagree on what happened.

A relational database gives you atomicity inside its own walls. You can insert rows into two tables in one transaction and trust that a crash rolls both back. Once the second write crosses the network to Kafka or Amazon SNS, that safety ends.

## The running example: saving and announcing an order

Our platform runs **Securities Order Intake** for more than 40 teams. When a client sends an order and Risk approves it (SD01), the intake service must do two jobs:

1. Save the accepted order in its Postgres `orders` table.
2. Publish an `OrderAccepted` event to the Kafka topic `orders.order-accepted.v1` (SD03), where Booking, Compliance, Notifications, and Analytics read it.

In code, the plain version looks safe:

```java
public void acceptOrder(Order order) {
    orderRepository.save(order);        // 1. write to Postgres and commit
    kafkaProducer.send(                 // 2. publish to Kafka
        "orders.order-accepted.v1",
        order.accountId(),
        OrderAccepted.from(order));
}
```

Two lines of code, two different servers, and a gap between them that breaks in production.

## Publishing after commit: lost events

Saving to Postgres first and publishing after commit feels right: you only want to announce an order that is safely saved.

Now trace what happens when anything fails between line 1 and line 2:

- The intake pod crashes, runs out of memory, or restarts during a deploy.
- The network drops between the intake service and Kafka.
- Kafka times out or rejects the write.

Postgres already saved the order, so the client gets a success reply. Kafka never got `OrderAccepted`. Booking never books the trade, Compliance never checks it, and Notifications never emails the client. Postgres looks healthy, so no alert fires until a trader calls support.

Adding **in-memory retries** around `kafkaProducer.send(...)` helps when the network blinks, but it cannot survive a crash. If the pod dies while retrying, the event in memory dies with it. Saving the retry to disk first just creates another write to keep in sync.

```mermaid
flowchart TD
  I["Order Intake"]
  I -->|"1. INSERT order & COMMIT"| DB["Postgres: order saved"]
  DB -->|"Process crashes or network drops!"| X["2. Publish OrderAccepted (never sent)"]
  X --> K["Kafka: no OrderAccepted"]
  K --> R["Result: order exists in DB,<br/>downstream teams never hear about it"]
  R -.-> FX["Fix: transactional outbox + relay (SD05)"]
  classDef fix fill:#dcfce7,stroke:#166534,stroke-width:2px,color:#14532d
  class FX fix
```

```stepwalk
sd04-lost-events
```

## Publishing before commit: phantom events

The next idea is to flip the order, or to call Kafka inside the open database transaction before `COMMIT`:

```java
@Transactional
public void acceptOrder(Order order) {
    orderRepository.save(order);
    kafkaProducer.send("orders.order-accepted.v1", order.accountId(), OrderAccepted.from(order));
    // database COMMIT happens here
}
```

If Kafka fails, Postgres rolls back and neither system has the order. That looks cleaner — until the failure moves one line down.

Suppose Kafka accepts the event, and then `COMMIT` fails from a constraint error, a deadlock, a dropped connection, or a crash. Postgres rolls the order back. Kafka cannot undo a record that readers may already have seen. Now you have a **phantom event**: Booking and Compliance act on an `OrderAccepted` event for an order that does not exist.

Calling Kafka inside a database transaction adds a second cost. The service holds database locks and connections open while waiting on the broker over the network. If Kafka slows down, the connection pool fills up and the intake API stalls.

```stepwalk
sd04-phantom-events
```

## Out-of-order events without any crash

Dual writes can also break when nothing crashes. Suppose two requests update the same account at almost the same time. Transaction `T1` commits first in Postgres, and `T2` commits second. Right after `T1` commits, its thread pauses for garbage collection. `T2` publishes `E2` to Kafka first, and `T1` publishes `E1` second.

Postgres saved `T1` then `T2`, while downstream teams saw `E2` then `E1`. Two separate writes share no commit order.

```stepwalk
sd04-out-of-order
```

## Why teams avoid two-phase commit (2PC)

In theory, **two-phase commit (2PC)** lets a coordinator ask both systems to prepare, then commit together. In practice, teams rarely use 2PC across a database and a broker:

- **Missing support:** Modern brokers and cloud queues — including Kafka and Amazon SNS/SQS — do not take part in XA/2PC with a relational database.
- **Shared downtime:** If the broker is slow or down, 2PC blocks the database commit too. The intake service cannot save orders while the broker has a bad minute.
- **Extra locks and wait time:** Both systems hold locks across extra network round trips, which hurts throughput at scale.

## The way out: one atomic write first

Application code cannot make two separate systems atomic. The clean fix is to stop doing two writes in the request path.

Make the **database the single source of truth** for the request. Write the order row *and* an `OrderAccepted` event row into the same database inside one local transaction. Either both commit or both roll back. A separate background worker — a **relay** — then reads committed event rows and sends them to Kafka, retrying until Kafka accepts them.

That pattern is the **transactional outbox**. SD05 shows how the outbox and relay work end to end (outbox table layout, locking, and cleanup live on the Database channel).

## Recap

- A **dual write** updates two separate systems without a shared transaction, so the writes are not atomic.
- **Publishing after commit** loses events if a crash or broker error hits after commit; in-memory retries vanish on a crash.
- **Publishing before commit** risks **phantom events** if the database rolls back after the broker accepts the message, and holds DB locks open during broker calls.
- Even with no crashes, concurrent dual writes can commit in one order in the database and arrive in the opposite order on the broker.
- Teams avoid **2PC** because modern brokers rarely support it and it ties database uptime and speed to the broker.
- The fix is one local database transaction saving both the order and an event record, plus a relay to publish it (the **transactional outbox**, covered in SD05).

## Sources

- Martin Kleppmann, "Using logs to build a solid data infrastructure (or: why dual writes are a bad idea)": https://martin.kleppmann.com/2015/05/27/logs-for-data-infrastructure.html
- Confluent blog (Wade Waldron), "Understanding the Dual-Write Problem and Its Solutions": https://www.confluent.io/blog/dual-write-problem/
- microservices.io (Chris Richardson), "Pattern: Transactional outbox": https://microservices.io/patterns/data/transactional-outbox.html
- Debezium blog (Gunnar Morling), "Reliable Microservices Data Exchange With the Outbox Pattern": https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/
- AWS Prescriptive Guidance, "Transactional outbox pattern": https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html
