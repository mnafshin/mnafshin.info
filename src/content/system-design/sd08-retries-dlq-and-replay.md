---
title: 'Retries, Dead-Letter Queues, and Replay'
description: 'How to handle consumer failures safely using retry classification, exponential backoff with jitter, blocking vs non-blocking retries, metadata-rich dead-letter queues, and rate-limited replay.'
summary: 'Reliable event consumers separate temporary errors from poison pills, retry with capped exponential backoff and jitter, park unrecoverable messages in an alerted dead-letter queue with full context, and replay them safely through idempotent handlers.'
pubDate: '2026-12-23T16:00:00+01:00'
section: system-design
topic: sd08
draft: false
---

**Retries, dead-letter queues (DLQs), and replay** form the safety net for event-driven consumers. When a consumer fails to handle a message, it retries brief glitches after a wait, moves bad messages into a DLQ with error context, and replays them once the cause is fixed.

In [SD07](/system-design/sd07-idempotency-end-to-end/), we made **Booking** idempotent so repeat `OrderAccepted` events never debit an account twice. Idempotency makes retries safe, yet it does not tell us *when* to retry, *where* to park broken events, or *how* to bring them back. Let us trace what happens when **Booking** hits two different errors on **Securities Order Intake**.

## Separate retryable errors from poison pills

Every failure falls into one of two buckets, and mixing them up breaks a system:

- **Retryable (transient) errors:** a short database timeout, a `503 Service Unavailable` from the ledger, or a brief lock wait. Trying again a few seconds later often works.
- **Non-retryable errors (poison pills):** broken JSON, a missing required field, a schema mismatch, or a rule error such as an invalid ISIN (`XX0000000000`). No number of retries will fix a **poison pill**; it fails every time.

Send poison pills straight to the DLQ instead of burning CPU on them. For transient errors, use **capped exponential backoff with jitter**:

- **Exponential backoff** doubles the wait between tries (for example, 1 s, 2 s, 4 s, 8 s) so a slow service gets room to recover.
- **Jitter** adds a random slice to each wait. Without jitter, hundreds of consumers that failed in the same second all retry at once and hit the ledger with a retry storm.
- **Bounded attempts** cap the loop (say, 3 to 5 tries) so a broken service cannot trap a consumer forever.

(Broader sync HTTP tools—circuit breakers, bulkheads, and rate limits—belong in SD13.)

## Blocking vs non-blocking retries

Once Booking chooses to retry a transient error, it must decide whether to wait in place or move the event aside.

With **blocking retries**, the consumer sleeps and retries the same event before committing its offset. This keeps strict per-partition order ([SD06](/system-design/sd06-delivery-guarantees-ordering-partitions/)): no newer event for that account jumps ahead of the failed one. The cost is **head-of-line blocking**. One stuck order stalls every other account on that Kafka partition, and a long sleep can pass `max.poll.interval.ms` and force a consumer group rebalance.

With **non-blocking retries**, the consumer moves the failed event off the main path so healthy orders keep moving:

- On **Kafka**, Booking writes the failed `OrderAccepted` event to a staged **retry topic** (such as `orders.retry.1m`, then `orders.retry.5m`) and commits the main offset. A retry consumer reads each stage after its delay.
- On **queues like Amazon SQS**, the consumer lets the message return with a longer **visibility timeout**, hiding it until the next try while other workers clear the queue.

Non-blocking retries protect throughput, but they weaken order. While `OrderAccepted` waits in `orders.retry.1m`, a new `OrderCancelled` for the same order can land on the main topic and run first. Pick blocking retries when strict per-key order beats speed. Pick non-blocking retries when real-time SLA matters more and Booking can guard against out-of-order states (for example, with a version check).

```stepwalk
sd08-retry-topic-race
```

```mermaid
flowchart TD
  Main["orders.events<br/>(main topic)"] --> C["Booking Consumer"]
  C -->|"success"| Ok["Commit offset"]
  C -->|"poison pill<br/>(bad schema / 4xx)"| DLQ["Dead-Letter Queue<br/>(with error metadata)"]
  C -->|"transient error<br/>(timeout / 503)"| R1["Retry 1m -> 5m -> 30m"]
  R1 -->|"retries exhausted"| DLQ
  DLQ -->|"fix bug / inspect"| Replay["Controlled Replay<br/>(rate-limited, idempotent)"]
  Replay --> Main
```

## Dead-letter queues that do not become graveyards

A **dead-letter queue (DLQ)**—or dead-letter topic in Kafka—holds poison pills and events that use up their retry budget (such as `maxReceiveCount` in SQS or the last retry topic in Kafka).

A raw failed message is hard to debug at 3 a.m. Tag or wrap each DLQ event with clear metadata in headers, while leaving secrets and raw PII out:

```json
{
  "originalTopic": "orders.accepted",
  "originalPartition": 4,
  "originalOffset": 918422,
  "errorCode": "INVALID_ISIN",
  "errorMessage": "ISIN XX0000000000 failed checksum",
  "attemptCount": 1,
  "firstFailedAt": "2026-12-23T14:02:11Z",
  "correlationId": "corr-9b41",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736"
}
```

To stop a DLQ from turning into a silent graveyard, enforce three simple habits:

- **Alert on ingress or depth.** Notify the owning team as soon as events enter the DLQ, not weeks later when a client calls.
- **Set longer retention.** Give the DLQ a longer retention window than the main topic (such as 14–30 days) so failed events do not vanish over a long weekend before anyone checks them.
- **Assign one owner.** Each DLQ belongs to the team whose consumer writes to it, backed by a short triage runbook.

## Replaying messages safely

Fixing a bug or waiting for the ledger to recover is only half the job. You still need to **replay** (or **redrive**) the parked events, and a careless replay can spark a second outage. Follow three rules:

1. **Rely on idempotent consumers.** Replay can resend events that partly ran before a crash, so Booking still needs its transactional `processed_events` table from [SD07](/system-design/sd07-idempotency-end-to-end/).
2. **Throttle the redrive rate.** Dumping 100,000 parked events onto the main topic at full speed can drown live trading traffic. Cap the replay rate—for example, with SQS's `MaxNumberOfMessagesPerSecond` redrive setting or a rate-limited Kafka replay job.
3. **Filter stale or superseded events.** Redriven events mix with fresh traffic. Before replaying an `OrderAccepted` from yesterday, check whether that order was already cancelled or settled, and drop or quarantine stale items instead of blindly running them.

Many poison pills start as accidental schema breaks—a producer renames a field or swaps a number for a string. Next, in **SD09**, we will look at **event schemas, Avro, and schema registries** to catch bad payloads before they ever reach the broker.

## Recap

- Split errors early: retry transient glitches with capped exponential backoff and jitter, and send poison pills straight to the DLQ.
- Blocking retries keep per-partition order but stall neighbors; non-blocking retry topics or visibility timeouts protect speed at the cost of strict order.
- Attach routing, error, attempt, and trace metadata to every DLQ event, and back the DLQ with alerts, longer retention, and clear ownership.
- Keep replay safe by relying on idempotent consumers, throttling the redrive rate, and filtering out stale or superseded events.
- Stop schema-driven poison pills upstream with contracts and a schema registry (SD09).

## Sources

- Uber Engineering — *Building Reliable Reprocessing and Dead Letter Queues with Apache Kafka*: https://www.uber.com/blog/reliable-reprocessing/
- Confluent — *Error Handling Patterns for Apache Kafka Applications*: https://www.confluent.io/blog/error-handling-patterns-in-kafka/
- AWS Builders' Library — *Timeouts, retries, and backoff with jitter*: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
- Amazon SQS Developer Guide — *Using dead-letter queues in Amazon SQS*: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- Amazon SQS Developer Guide — *Configuring a dead-letter queue redrive in Amazon SQS*: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-configure-dead-letter-queue-redrive.html
