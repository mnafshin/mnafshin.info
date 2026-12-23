---
title: "Choosing a concurrency strategy per use case"
description: "How to choose between atomic SQL constraints, optimistic locking, pessimistic locking (FOR UPDATE / SKIP LOCKED), and distributed locks (PostgreSQL advisory locks or Redis with fencing tokens) per backend use case."
summary: "Match your concurrency strategy to contention, conflict cost, and transaction boundaries. We compare atomic SQL, optimistic locking, pessimistic locking, and distributed locks with fencing tokens across our online shop flows."
pubDate: '2026-12-23T14:58:00+01:00'
section: db
topic: choosing-a-concurrency-strategy
draft: false
---

Choosing a **concurrency strategy** comes down to three questions: how often two requests touch the same rows (**contention**), how expensive a conflict is, and whether the work stays inside one database transaction or crosses external systems. No single locking mechanism fits every endpoint — good backend design matches the strategy to the use case.

## Start simple: atomic SQL and constraints

Before adding explicit locks, check whether a single atomic statement or a database constraint already prevents the race.

Deducting stock can often be one conditional `UPDATE ... WHERE quantity_on_hand >= $qty` (Article 7). Stopping duplicate payment rows when a client retries a timed-out request takes only a `UNIQUE` idempotency key:

```sql
ALTER TABLE payments ADD COLUMN idempotency_key text UNIQUE;

INSERT INTO payments (order_id, amount, method, idempotency_key)
VALUES (5, 39.90, 'card', 'pay-order-5-attempt-1')
ON CONFLICT (idempotency_key) DO NOTHING
RETURNING payment_id;
```

There is no lock code to maintain, no retry storm, and PostgreSQL enforces the rule across every service and script.

## When to choose optimistic locking

Choose **optimistic locking** (a `version` column plus HTTP `412 Precondition Failed` from Article 7) when **contention is low** and edits span human think-time across separate HTTP requests — such as staff updating a `products` price or a shopper editing their `customers` profile.

Because no database lock is held while a form sits open in a browser, connection usage stays low and deadlocks do not happen. The trade-off appears under heavy contention on a single row: many transactions fail their version check and retry, wasting work.

## When to choose pessimistic locking

Choose **pessimistic locking** (`SELECT ... FOR UPDATE` or `FOR NO KEY UPDATE`) when **contention is high** on a hot row inside one short database transaction, and retries would thrash — for example, a flash sale hitting one `inventory` row or a multi-step balance transfer.

For background workers claiming pending orders, add `SKIP LOCKED` so workers grab different rows without blocking each other:

```sql
BEGIN;

SELECT order_id
FROM orders
WHERE status = 'pending'
ORDER BY placed_at
FOR UPDATE SKIP LOCKED
LIMIT 1;

COMMIT;
```

Keep pessimistic transactions short and lock multi-row sets in deterministic order to avoid deadlocks (Article 7).

## When to choose a distributed lock (and its limits)

Choose a **distributed lock** when coordination must reach *outside* a single database transaction — such as ensuring only one app instance runs a nightly reconciliation job, or preventing duplicate calls to an external payment gateway. (As we saw in Article 5, never hold a database transaction open across an HTTP call.)

Teams usually reach for a Redis lease with a TTL (covered in Season 4) or, when every node already shares PostgreSQL, a transaction-scoped **advisory lock** that releases automatically on `COMMIT` or `ROLLBACK`:

```sql
BEGIN;

SELECT pg_try_advisory_xact_lock(hashtext('daily-reconciliation')) AS acquired;

COMMIT;
```

Keep Martin Kleppmann's **efficiency vs correctness** distinction in mind. A TTL lease is great for *efficiency* (avoiding duplicate work), but it cannot guarantee *correctness* alone: if a worker pauses for garbage collection or a network stall longer than the TTL, a second worker acquires the lock and both write concurrently.

For true correctness, pair a distributed lock with a **fencing token** — a monotonically increasing number issued with each lock grant and checked by the database — or a `UNIQUE` idempotency key:

```sql
ALTER TABLE orders ADD COLUMN fence_token bigint NOT NULL DEFAULT 0;

UPDATE orders
SET status = 'shipped', fence_token = 42
WHERE order_id = 1 AND fence_token < 42;
```

If the paused worker wakes up carrying stale token `41`, `WHERE fence_token < 41` rejects the stale write with `0` rows updated.

## Online shop cheat sheet

| Shop use case | Strategy | Why |
| --- | --- | --- |
| Retried payment webhook | `UNIQUE` idempotency key (`ON CONFLICT DO NOTHING`) | Enforced by PostgreSQL with no explicit locking |
| Staff editing product catalog | Optimistic (`version` + HTTP `412`) | Low contention; spans human think-time across requests |
| Flash-sale inventory deduction | Conditional `UPDATE` or `SELECT ... FOR UPDATE` | High contention on one row inside a short transaction |
| Background fulfillment workers | `SELECT ... FOR UPDATE SKIP LOCKED` | Workers claim distinct orders without blocking |
| Singleton cron job / external API guard | Distributed lock (advisory lock or Redis) + fencing token / `UNIQUE` | Spans outside one DB transaction; fencing enforces correctness |

## Recap

- Start with **atomic SQL and `UNIQUE` constraints** whenever a single statement or idempotency key can eliminate the race.
- Use **optimistic locking** (`version` + HTTP `412`) for low-contention edits spanning human think-time across HTTP requests.
- Use **pessimistic locking** (`FOR UPDATE`, `SKIP LOCKED`) for high-contention hot rows or worker queues inside short database transactions.
- Use **distributed locks** (PostgreSQL advisory locks or Redis leases) only when coordinating across nodes or external systems outside a single DB transaction.
- Treat TTL leases as an *efficiency* tool; for *correctness*, always pair them with a **fencing token** or a database `UNIQUE` constraint.

## Sources

- PostgreSQL Documentation: [13.3. Explicit Locking (13.3.5. Advisory Locks)](https://www.postgresql.org/docs/current/explicit-locking.html)
- Martin Kleppmann: [How to do distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html)
- OneEnv: [Distributed Lock Redis vs Postgres: Redlock, Advisory Locks, Fencing](https://blog.oneenv.io/articles/distributed-lock-redis-vs-postgres-redlock-advisory-locks-fencing)
- Netguru: [Pg_advisory_lock: Choosing the right variant](https://www.netguru.com/blog/advisory-locks)
