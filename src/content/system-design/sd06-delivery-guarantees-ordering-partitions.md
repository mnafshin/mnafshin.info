---
title: 'Delivery Guarantees, Ordering, and Partitions'
description: 'Why at-least-once is the practical default for business events, what broker exactly-once really covers, and how partition keys, hot keys, and retries govern ordering in Kafka and Amazon SQS FIFO.'
summary: 'At-least-once delivery is the default for business events because broker-level exactly-once cannot span external side effects. This article compares delivery semantics, explains how Kafka partitions and SQS FIFO message groups scale ordering, and shows how partition key choice, hot keys, and retries affect order.'
pubDate: '2026-12-23T14:00:00+01:00'
section: system-design
topic: sd06
draft: false
---

A **delivery guarantee** tells you how many times a message can reach a consumer when networks drop or processes crash. **Ordering** tells you whether consumers see messages in the exact order they were sent. You cannot get strict global order and high scale at the same time, so brokers scope order to a **partition** or a **message group**.

In [SD05](/system-design/sd05-transactional-outbox-and-relay/), Securities Order Intake added a transactional outbox and relay so committed events reach the broker safely. Once `OrderAccepted`, `OrderFilled`, and `OrderCancelled` land on `orders.events`, downstream teams like Portfolio Ledger and Settlement need two clear rules: can an event arrive twice, and do events for one order stay in order?

## The three delivery guarantees

Every broker offers three basic delivery contracts:

- **At-most-once** delivers a message zero or one times. The producer sends and moves on without waiting (`acks=0`), or the consumer commits its offset *before* it runs its work. You never see a duplicate, but a crash silently drops the event. That fits metrics or click logs, not trade orders.
- **At-least-once** delivers a message one or more times. The producer retries until the broker confirms the write (`acks=all`). The consumer commits its offset *after* its work succeeds. No committed event is lost, but a crash right before the offset commit causes a retry and a duplicate. This is the default choice for business events.
- **Exactly-once** aims to process each event once even when nodes fail. Apache Kafka offers idempotent producers and transactional `consume -> transform -> produce` flows. Amazon SQS FIFO drops duplicate sends within a five-minute window.

The key limit of **exactly-once** is its scope. Kafka transactions only cover reads and writes *inside* Kafka. As soon as Portfolio Ledger writes to Postgres or Settlement calls a clearing API, Kafka cannot roll back that outside call. Across a broker and a downstream service, "effectively once" always means **at-least-once delivery plus an idempotent consumer**. We design that full pattern in SD07.

## Why global order does not scale

Suppose `orders.events` forced one strict global order across every trade and every account. Every producer would write to one single log, and only one consumer thread could read it at a time. Adding more consumer instances would not speed up the backlog.

Brokers scale past this wall by splitting one stream into ordered lanes:

- **Apache Kafka** splits a topic into **partitions**. Inside a consumer group, each partition goes to at most one consumer at a time. That consumer reads the partition in strict offset order, while other consumers read other partitions in parallel.
- **Amazon SQS FIFO** groups messages by a required `MessageGroupId`. Messages with the same group ID arrive in strict FIFO order and stay locked while in flight until deleted or timed out. Other groups run in parallel on other consumers.

In both brokers, order holds **inside** one partition or message group, never **across** them.

```mermaid
flowchart TD
  P["Order Intake (Producer)<br/>partition key = orderId"]
  P -->|"hash(Order-42)"| P0["Partition 0 (strict order)<br/>1. OrderAccepted -> 2. OrderFilled"]
  P -->|"hash(Order-99)"| P1["Partition 1 (strict order)<br/>1. OrderAccepted -> 2. OrderCancelled"]
  P0 --> C0["Consumer A<br/>(one partition, strict offset order)"]
  P1 --> C1["Consumer B<br/>(runs in parallel)"]
```

## Picking a partition key and avoiding hot keys

To keep related events in the same lane, the producer sets a **partition key** (or `MessageGroupId`). The broker hashes that key to pick a partition, so matching events always land in the same **log**, the append-only list of records in that partition explained in [SD03](/system-design/sd03-queues-vs-logs/).

```java
// Producer config: enable.idempotence=true, acks=all
ProducerRecord<String, byte[]> record = new ProducerRecord<>(
    "orders.events",
    order.orderId(),          // key: keeps one order's events in sequence
    serialize(orderAccepted)
);
producer.send(record);
```

Your key choice depends on the rule your domain must protect. For Securities Order Intake, compare two keys:

- **Key by `orderId`**: keeps `OrderAccepted -> OrderFilled -> OrderCancelled` in order for each order. Because there are many distinct order IDs, traffic spreads cleanly across partitions.
- **Key by `accountId`**: also keeps order across *multiple* orders for the same client, which helps if Portfolio Ledger checks buying power across rapid orders. The risk is **hot keys**. If one large fund sends 30% of daily trades, its single partition falls behind and slows down every other account hashed to that same lane.

Start with the narrowest key that protects your business rule (`orderId` before `accountId`). Watch out for one trap too: **adding partitions** to a Kafka topic changes the key-to-partition hash. New events for the same key can land on a different partition and be read out of order while the old partition drains.

## How retries and threads break order

A partition key only guarantees order **inside the broker's log**. Order can still break *before* the log (when a producer retries) or *after* the log (inside your consumer's threads or retry path).

```mermaid
flowchart TD
  P["1. Before the log: Producer retry<br/>Batch 1 (Accepted) fails and retries after Batch 2 (Filled)"]
  P --> LOG
  P -.-> PF["Fix: enable.idempotence=true<br/>(retries stay in send order)"]
  LOG["Broker Partition 0 (ordered)<br/>1. Order-42 Accepted  ->  2. Order-42 Filled"]
  LOG --> T["2. After the log: Unordered thread pool<br/>Thread B finishes Filled before Thread A finishes Accepted"]
  LOG --> R["3. After the log: Consumer retry trap (Accepted fails)<br/>Skip to retry topic -> Filled runs on stale state<br/>Pause partition -> blocks Order-99 (head-of-line)"]
  T -.-> TF["Fix: 1 thread per partition<br/>or shard by orderId"]
  R -.-> RF["Fix: retry topic plus a<br/>version check on replay<br/>(see SD08)"]
  classDef fix fill:#dcfce7,stroke:#166534,stroke-width:2px,color:#14532d
  class PF,TF,RF fix
```

### 1. Producer retries overtaking newer batches

A producer often keeps several batches in flight at once for throughput. Suppose Batch 1 carries `OrderAccepted` for `Order-42` and Batch 2 carries `OrderFilled`. If Batch 1 hits a brief network error while Batch 2 succeeds, retrying Batch 1 writes `OrderAccepted` *after* `OrderFilled` in the partition.

Turn on Kafka's idempotent producer (`enable.idempotence=true`, now the default). It attaches a per-partition sequence number to every batch so the broker rejects duplicates and keeps retries in send order.

```stepwalk
producer
```

### 2. Unordered thread pools inside the consumer

Kafka delivers Partition 0 to your consumer in exact offset order: `OrderAccepted`, then `OrderFilled`. If the consumer immediately hands both records to a shared worker thread pool, order is gone—Thread B can finish `OrderFilled` while Thread A is still writing `OrderAccepted`.

Keep processing single-threaded per partition. If you need extra concurrency inside one partition, shard records in memory by `orderId` so every event for `Order-42` still runs on one single-threaded worker queue.

```stepwalk
threads
```

### 3. The consumer retry trap: stale state vs. head-of-line blocking

Now suppose `OrderAccepted` for `Order-42` fails inside the consumer because of a short database timeout. You face an uncomfortable choice:

- **Skip and retry later (non-blocking):** you park `OrderAccepted` on a retry topic and advance the offset. Moments later, `OrderFilled` arrives and runs against an order that does not exist yet.
- **Stop and wait (blocking):** you pause Partition 0 until `OrderAccepted` succeeds. `Order-42` stays in order, but `Order-99` and every other order sharing that partition freeze behind it—this is **head-of-line blocking**.

```stepwalk
retry
```

There is no free way out of this trade-off; you choose based on whether your domain can tolerate out-of-order retries or brief partition stalls. We design retry topics, dead-letter queues, and safe replay in [SD08](/system-design/sd08-retries-dlq-and-replay/).

## Recap

- **At-least-once** is the default for business events; at-most-once loses data on crashes, and broker exactly-once only covers broker-internal pipelines.
- End-to-end **effectively-once** behavior across a broker and a service needs at-least-once delivery plus an idempotent consumer (SD07).
- Global order caps you at one consumer; scope order to a **Kafka partition** or **SQS FIFO `MessageGroupId`** instead.
- Pick the narrowest key that protects your business rule (`orderId` before `accountId`) to avoid **hot keys**, and plan carefully before adding partitions.
- Keep per-key order intact by using idempotent producers, avoiding unordered consumer thread pools, and designing retries with care (SD08).

## Sources

- Confluent Documentation, "Kafka Message Delivery Guarantees": https://docs.confluent.io/kafka/design/delivery-semantics.html
- AWS Documentation, "FIFO queue delivery logic in Amazon SQS": https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-understanding-logic.html
- Confluent Blog (Neha Narkhede & Guozhang Wang), "Exactly-Once Semantics Are Possible: Here's How Kafka Does It": https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/
- Lydtech Consulting / Avonmor, "Kafka Keys, Partitions and Message Ordering": https://www.lydtechconsulting.com/blog/kafka-message-keys
- Confluent Developer (Jun Rao), "Configuring Durability, Availability, and Ordering Guarantees": https://developer.confluent.io/courses/architecture/guarantees/
