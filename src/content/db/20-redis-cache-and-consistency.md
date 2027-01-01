---
title: "Redis as a cache and coordination store"
description: "How to use Redis as a cache beside PostgreSQL, why a cached value can be stale, and why a Redis lock is a coordination tool rather than the source of truth."
summary: "Redis keeps hot data in memory so repeated reads can skip PostgreSQL. The cache can be stale, so writes must update or delete the cached key, and the database stays the source of truth. Redis can also coordinate short-lived locks, but a lock is not a substitute for a database constraint."
pubDate: '2027-01-01T10:35:00+01:00'
section: db
topic: redis-cache-and-consistency
draft: false
---

**Redis** is an in-memory data store. Backend applications often use it as a **cache**: a fast copy of data that still lives in PostgreSQL. They also use it as a **coordination store** for short-lived locks and rate counters. Those are different jobs, and neither one makes Redis the system of record for orders.

## Cache-aside: the application fills the cache

The common pattern is **cache-aside**:

1. Read the key from Redis.
2. On a miss, read PostgreSQL.
3. Store the value in Redis with a time to live.
4. On the next write, delete or replace the key.

```text
GET product:5
-- miss, then:
-- SELECT name, price FROM products WHERE product_id = 5 AND deleted_at IS NULL
SET product:5 '{"name":"Espresso","price":"12.00"}' EX 60
```

A time to live, here 60 seconds, bounds how long a forgotten invalidation can serve a stale value. It is a safety net, not the update strategy.

The database stays authoritative. If Redis is empty or down, the application reads PostgreSQL and stays correct, only slower. Design the fallback before you depend on the cache.

## Stale data is the consistency problem

The race is simple. Request A reads price 12.00 from PostgreSQL and is about to fill the cache. Request B updates the price to 12.50 and deletes the key. Request A then writes 12.00 into Redis. The cache is now stale until the TTL expires.

Common defenses:

- Delete the cache key **after** the database commit, not before. A delete before commit lets another request refill the cache from the old committed row.
- Keep TTLs short for data that changes.
- Do not cache a value that a payment or stock check will trust. Those reads go to PostgreSQL, as the locking articles required.
- Include a version in the cached value if a late writer must not overwrite a newer one.

There is no setting that makes a cache and a database update as one atomic action across both systems. Treat a cache hit as a recent copy.

## What Redis is good at besides caching

Redis structures fit coordination:

- A counter with `INCR` and `EXPIRE` can implement a simple rate limit.
- `SET key value NX EX 10` sets a key only if it does not exist, and expires it after 10 seconds. That is the core of a simple lock.
- A sorted set can hold a leaderboard or a delayed-job schedule.

A lock in Redis is not the same as `SELECT ... FOR UPDATE`. The database lock is tied to a transaction and released on commit or rollback. A Redis lock is a lease: it expires, the process can pause past the expiry, and another worker can acquire it. Article 8 and System Design SD12 cover when a distributed lock is the right tool. For preventing oversell of one product row, the database constraint or conditional update is still the source of truth.

Also set `maxmemory` and an eviction policy. A cache that grows without a limit becomes an outage. `allkeys-lru` evicts less recently used keys when memory is full. Do not use that policy for locks or rate-limit counters you cannot afford to lose; put those on a Redis instance that does not evict them, or keep the source of truth elsewhere.

```mermaid
flowchart TD
  Read["Read product:5"] --> Hit{"Cache hit?"}
  Hit -->|yes| Return["Return cached copy"]
  Hit -->|no| Db["Read PostgreSQL"]
  Db --> Fill["SET with TTL"]
  Write["Update price in PostgreSQL"] --> Del["DEL product:5 after commit"]
```

## Recap

- Use Redis as a **cache** of data that PostgreSQL still owns.
- **Cache-aside** reads Redis first, then the database, and deletes the key after a committed write.
- A TTL limits stale data. It does not make the cache exact.
- Redis locks and counters are **coordination**, with expiry and failure modes of their own.
- Do not let an unbounded cache evict data you treat as authoritative.

## Sources

- Redis Documentation: [SET](https://redis.io/docs/latest/commands/set/)
- Redis Documentation: [Key eviction](https://redis.io/docs/latest/develop/reference/eviction/)
- Redis Documentation: [Distributed locks](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/)
- AWS: [Caching strategies and consistency](https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/caching-patterns.html)
