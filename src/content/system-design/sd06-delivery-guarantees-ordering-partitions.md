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

## Picking a partition key and avoiding hot keys

To keep related events in the same lane, the producer sets a **partition key** (or `MessageGroupId`). The broker hashes that key to pick a partition, so matching events always land in the same log.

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

Even with a good key, three common bugs break per-key order:

1. **Producer retries without idempotence**: a producer sends `OrderAccepted` and `OrderFilled` with several requests in flight. If the first batch fails and retries after the second succeeds, the broker stores `OrderFilled` first. Turn on Kafka's idempotent producer (`enable.idempotence=true`, now the default) so per-partition sequence numbers block both duplicates and out-of-order retries.
2. **Unordered thread pools in a consumer**: a consumer polls a partition in order and hands records to a worker pool. Order breaks the moment thread B finishes `OrderFilled` before thread A finishes `OrderAccepted`. If you need extra concurrency inside one partition, route each key to its own single-threaded queue.
3. **Non-blocking consumer retries**: if `OrderAccepted` fails and the consumer moves it to a retry topic while advancing the offset, `OrderFilled` runs first on stale state. On the other hand, pausing the whole partition until the retry passes blocks every other key on that lane (head-of-line blocking). We cover retry topics, dead-letter queues, and replay trade-offs in SD08.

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
