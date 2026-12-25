---
title: 'Concurrency Control Across Services: Optimistic vs Distributed Locks'
description: 'How to prevent lost updates across services with HTTP ETag and version checks, when distributed leases and fencing tokens are needed, and how to pick the simplest concurrency tool.'
summary: 'Prevent lost updates across services with optimistic concurrency using version fields or HTTP ETag and If-Match headers, reserve distributed locks with leases for narrow coordination cases, pair them with monotonically increasing fencing tokens whenever correctness is at stake, and default to single-writer partitioning or optimistic checks first.'
pubDate: '2026-12-23T20:00:00+01:00'
section: system-design
topic: sd12
draft: false
---

**Cross-service concurrency control** keeps parallel requests or workers from overwriting each other when work spans more than one service or database commit. Inside one database, row locks and isolation levels handle that job (those mechanics live on the Database channel). Across services, holding a database lock while waiting on a network call ties up connections, risks deadlocks, and breaks down when a peer is slow. Platform teams rely instead on version checks, single-writer routing, and narrow distributed locks paired with fencing tokens.

## Optimistic concurrency across service boundaries

In our **Securities Order Intake** platform, suppose a trader's app and a risk service both read open order `ord-4821`. The trader raises the limit price while the risk service cancels the order. Without a version check, the second write wipes out the first. That bug is a **lost update**.

**Optimistic concurrency control** stops lost updates without holding any lock. The owning service puts a version on every read, and every write must send that version back. Over HTTP, the standard pair is an `ETag` response header and an `If-Match` request header:

```http
# 1. Both callers read the current order
GET /orders/ord-4821
-> 200 OK
-> ETag: "7"

# 2. Risk service cancels first and bumps the version to "8"
PATCH /orders/ord-4821
If-Match: "7"
{"status": "CANCELLED"}
-> 200 OK
-> ETag: "8"

# 3. Trader's stale update arrives with the old version
PATCH /orders/ord-4821
If-Match: "7"
{"limitPrice": 142.50}
-> 412 Precondition Failed
```

Inside the order service, that update runs as one guarded write (`WHERE id = 'ord-4821' AND version = 7`). When zero rows match, the API returns `412 Precondition Failed` (or `409 Conflict` if you pass a `version` field in JSON instead of HTTP headers). The caller reloads the order, sees it is now `CANCELLED`, and stops instead of overwriting it.

Optimistic checks fit most service APIs. No lock sits open across network hops, no lock server is needed, and the pattern scales well while conflicts on the same row stay rare.

```stepwalk
sd12-optimistic-etag
```

## Distributed locks and leases: efficiency vs correctness

Sometimes a version check on one database is not enough. For instance, two worker pods might wake up to run the same scheduled settlement job against a clearing broker. Here teams reach for a **distributed lock**: a shared **lease** kept in a store like Redis, etcd, or ZooKeeper so only one worker runs the job at a time.

Every lease needs a **time-to-live (TTL)**. Without a TTL, a worker that crashes mid-job holds the lock forever and stalls the pipeline.

Before adding a lock, ask Martin Kleppmann's key question: is this lock for **efficiency** or for **correctness**?

- **Efficiency:** The lock avoids wasted work, such as two pods running the same end-of-day fee job or sending the same alert twice. If the lock slips once, you pay a bit more compute, but no state breaks. A simple Redis lease is usually enough.
- **Correctness:** Two writers at once would corrupt state or send the same settlement batch twice to a broker that lacks idempotency. For correctness, a TTL lease alone is not safe.

## Why a TTL lease alone is unsafe for correctness

A lease only marks a lock free after a clock window ends. It cannot stop a paused process from waking up later.

Trace what happens during our settlement job:

1. Worker A takes the lock with a 10-second TTL.
2. Worker A hits a 15-second garbage-collection (GC) pause or network stall right before sending its batch.
3. At second 10, the lease expires. Worker B takes the lock and sends the batch.
4. At second 15, Worker A wakes up, still thinks it owns the lock, and sends the same batch again.

Adding more lock nodes—such as multi-node Redis setups using Redlock—does not fix a client pause after the lock is granted. Clock jumps across hosts make time-based lock rules even weaker.

## Making locks safe with fencing tokens

To protect correctness across pauses, pair the lock with a **fencing token**: a rising number (such as `33`, then `34`) issued by a consensus-backed lock store (like etcd, ZooKeeper, or Hazelcast's `FencedLock`) each time a lease is granted.

1. Worker A gets the lock with token `33`, then pauses.
2. Its lease expires. Worker B gets the lock with token `34` and writes to the clearing store. The store saves `34` as the highest token seen.
3. Worker A wakes up and sends its late write with token `33`. The store sees `33 < 34` and rejects it.

```stepwalk
sd12-fencing-tokens
```

Notice the rule: **the target store or service must check the token**. If an external broker cannot check a rising token (or an idempotency key from [SD07](/system-design/sd07-idempotency-end-to-end/)), no lock server in front of it can make correctness airtight by itself.

```mermaid
sequenceDiagram
  participant A as Worker A
  participant Lock as Lock Store
  participant B as Worker B
  participant Store as Storage

  A->>Lock: Acquire lease
  Lock-->>A: Granted (fencing token = 33)
  Note over A: GC pause (lease expires!)
  B->>Lock: Acquire lease
  Lock-->>B: Granted (fencing token = 34)
  B->>Store: Write settlement (token = 34)
  Store-->>B: OK (records last_token = 34)
  Note over A: Worker A wakes up
  A->>Store: Stale write (token = 33)
  Store-->>A: Rejected (33 < 34)
```

## Choosing the right concurrency tool

Pick the simplest tool that keeps your rule true, in this order:

1. **Single-writer partitioning:** For event streams, partition by `orderId` or `accountId` ([SD06](/system-design/sd06-delivery-guarantees-ordering-partitions/)) so one worker handles each key in order—no lock needed.
2. **Optimistic checks (`ETag` / `version`):** Default for sync APIs and record updates across services.
3. **Idempotency keys:** Pair with retries ([SD07](/system-design/sd07-idempotency-end-to-end/)) so a resent call never applies twice.
4. **Distributed lease (plus fencing tokens for correctness):** Keep for narrow jobs like singleton cron tasks, and add consensus-backed fencing tokens whenever a stale write would corrupt state.

When optimistic writes return `412` or lock waits time out, callers need bounded timeouts, retries, and backoff so conflicts do not spark retry storms—our topic in **SD13**.

## Recap

- **Optimistic concurrency** passes a `version` or HTTP `ETag` + `If-Match` across services and rejects stale writes with `412 Precondition Failed` or `409 Conflict`.
- **Distributed locks** use TTL leases so crashed workers do not block forever, and work well for **efficiency** tasks like skipping duplicate cron runs.
- **TTL leases alone are unsafe for correctness** because a GC pause or network stall lets a stale worker write after its lease expires.
- **Fencing tokens** close that gap by giving each lock holder a rising number that the target service or store checks on every write.
- **Start simple:** prefer single-writer partitions or optimistic version checks before adding a distributed lock.

## Sources

- [MDN Web Docs — HTTP Conditional Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests)
- [Martin Kleppmann — How to do distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html)
- [Redis Documentation — Distributed Locks with Redis](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/)
- [Hazelcast Documentation — FencedLock](https://docs.hazelcast.com/hazelcast/5.7/data-structures/fencedlock)
- [Martin Fowler — Optimistic Offline Lock](https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html)
- [NILUS Consulting — Distributed Locks and Alternatives in Microservices](https://www.nilus.be/blog/distributed_locks_and_alternatives_in_microservices/)
