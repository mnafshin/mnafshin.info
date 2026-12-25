---
title: 'Idempotency End to End: Idempotency-Key APIs and Idempotent Consumers'
description: 'How to make both HTTP entry points and event consumers safe to retry using Idempotency-Key records, payload fingerprints, natural idempotency, and transactional deduplication tables.'
summary: 'Idempotency means running the same action more than once leaves the system in the same state as running it once. To keep retries safe across a workflow, you need an Idempotency-Key check on mutating APIs and an idempotent consumer pattern on event handlers.'
pubDate: '2026-12-23T15:00:00+01:00'
section: system-design
topic: sd07
draft: false
---

**Idempotency** means running the same action more than once leaves the system in the same state as running it once. Networks drop packets, clients time out, and brokers deliver messages more than once. Without idempotency at every write point, one retry can place a second trade or charge an account twice.

In [SD06](/system-design/sd06-delivery-guarantees-ordering-partitions/), we saw that "effectively once" processing needs at-least-once delivery plus an idempotent consumer. Now let us trace **Securities Order Intake** end to end: first when a client retries `POST /orders` after a network timeout, and second when downstream **Booking** gets a repeat `OrderAccepted` event.

## Making HTTP writes safe with Idempotency-Key

HTTP `GET`, `PUT`, and `DELETE` are idempotent by rule, while `POST /orders` is not. If a trading app calls `POST /orders` and the link drops before any reply comes back, the client cannot tell if the server missed the call, or saved the order and failed to reply.

To make `POST` safe to retry, the client creates a unique **idempotency key** (often a UUID) per order and sends it in the `Idempotency-Key` header, following the IETF HTTPAPI draft and Stripe's and AWS's patterns. The server scopes each key to the caller or tenant so two clients never clash.

A solid `Idempotency-Key` flow follows four rules:

- **Check the payload fingerprint.** Store a hash of the request body with the key. If a client reuses the key with a different quantity or symbol, reject it with `422 Unprocessable Content` (some APIs return `400` or `409`) instead of replaying the old response.
- **Guard in-flight requests.** Two retries can hit the server together. Write an `IN_PROGRESS` row (or lock on the unique key) before doing work. If a second call sees that key is still running, return `409 Conflict` so the client backs off and retries.
- **Commit the response with the write.** Save the order row, the outbox event ([SD05](/system-design/sd05-transactional-outbox-and-relay/)), and the stored response (status and body) in the **same database transaction**. On a later retry, skip the business write and return that saved response.
- **Set a clear expiry window (TTL).** Keys cannot live forever. Pick a window that covers client retries—often 24 hours to 7 days—and purge old keys in the background. Document this window so callers know when a late retry counts as a new call.

```http
POST /orders HTTP/1.1
Host: orders.internal
Idempotency-Key: "8e03978e-40d5-43e8-bc93-6894a57f9324"
Content-Type: application/json

{"accountId":"ACC-42","symbol":"AAPL","side":"BUY","quantity":100}
```

Why not hash request fields on the server instead? A trader may place two real `BUY 100 AAPL` orders two minutes apart. A client-made key separates a retry from a second identical trade.

```stepwalk
sd07-idempotency-key
```

## Making event consumers idempotent

After Order Intake commits, the outbox relay publishes `OrderAccepted` with at-least-once delivery. Downstream **Booking** can see that event twice if a worker crashes after writing to its database but before saving its broker offset.

You can make Booking safe in two ways.

### 1. Natural idempotency

Some writes are naturally idempotent because they set a final state instead of a delta:

- **Set-state updates:** `UPDATE orders SET status = 'CANCELLED' WHERE order_id = ?` gives the same result on run one and run ten.
- **Upserts on a natural key:** inserting a booking row keyed by `order_id` with `ON CONFLICT (order_id) DO NOTHING` skips repeats on its own.
- **Version checks:** applying an event only when `incoming_version > current_version` blocks repeats and stale out-of-order events.

Use natural idempotency whenever the model fits. It needs no extra table and never expires.

### 2. The transactional inbox table

Other actions are *not* naturally idempotent, such as debiting cash (`balance = balance - 100`). For these, add a `processed_events` table keyed by `event_id` (or `(consumer_group, event_id)` when handlers share a database).

In **one local database transaction**, Booking inserts `event_id` and updates the balance:

```sql
BEGIN;
INSERT INTO processed_events (event_id, processed_at)
VALUES (:eventId, NOW())
ON CONFLICT (event_id) DO NOTHING;
-- If 0 rows were inserted, skip: this event was already applied.
UPDATE cash_accounts
SET balance = balance - :notional
WHERE account_id = :accountId;
COMMIT;
```

If the insert conflicts, Booking skips the debit and commits its broker offset. Because the marker and balance update share one ACID transaction, a crash commits both or rolls back both. (Deep table layout, lock tuning, and partition cleanup for `processed_events` live on the Database track.)

```mermaid
flowchart TD
  E["OrderAccepted arrives<br/>(event_id)"] --> TX
  subgraph TX["Booking: Single DB Transaction"]
    I["INSERT INTO processed_events<br/>ON CONFLICT DO NOTHING"]
    I -->|"0 rows (duplicate)"| Skip["Skip work & commit offset"]
    I -->|"1 row (first time)"| Apply["Update ledger / position<br/>& COMMIT"]
  end
  Apply --> Ack["Commit broker offset"]
```

## Why external dedup caches still leak duplicates

A common trap is checking Redis before Postgres—for example, calling `SETNX event_id` in Redis, then updating the balance. That brings back the dual-write problem ([SD04](/system-design/sd04-dual-write-problem/)) on the consumer side:

- **Write Redis first, then Postgres:** if Booking crashes in between, Redis marks the event done while Postgres never ran the debit. The retry is skipped and data is lost.
- **Write Postgres first, then Redis:** if Booking crashes after Postgres commits, Redis has no key. The retry runs the debit twice.

Redis can serve as a fast hint to shed obvious repeats, but it is **never** the source of truth. Only a check inside the same transaction as the state change closes the crash gap.

```stepwalk
sd07-dedup-cache
```

When Booking must call an external settlement API that cannot join its database transaction, pass a stable idempotency key derived from `event_id` to that downstream API.

## Recap

- **Idempotency** means repeating an API call or event leaves the system in the same state as running it once.
- On mutating HTTP endpoints, use a client-generated **`Idempotency-Key`**, verify a **payload fingerprint** (`422` on mismatch), guard **in-flight calls** (`409`), commit the saved response in the **same transaction** as the write, and document a **TTL**.
- On event consumers, prefer **natural idempotency** (set-state, upserts, version checks) when the domain allows it.
- For non-idempotent deltas, insert into **`processed_events`** in the **same local database transaction** as the business update.
- Never rely on a separate Redis check outside the database transaction for correctness—a crash between the two stores still drops or doubles work.
- With writes now safe to repeat end to end, **SD08** covers how to **retry**, isolate poison messages in a **dead-letter queue (DLQ)**, and **replay** safely.

## Sources

- IETF HTTPAPI Working Group, *The Idempotency-Key HTTP Header Field* (`draft-ietf-httpapi-idempotency-key-header-09`): https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-09.html
- Stripe Blog (Brandur Leach), *Designing robust and predictable APIs with idempotency*: https://stripe.com/blog/idempotency
- AWS Builders' Library (Malcolm Featonby), *Making retries safe with idempotent APIs*: https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-apis/
- Microsoft Learn (Azure Architecture Center), *Idempotent Consumer Pattern*: https://learn.microsoft.com/en-us/azure/architecture/patterns/idempotent-consumer
- Chris Richardson (microservices.io), *Pattern: Idempotent Consumer*: https://microservices.io/patterns/communication-style/idempotent-consumer.html
