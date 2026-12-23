---
title: "Isolation levels and anomalies"
description: "How PostgreSQL MVCC snapshots and its three real isolation levels (Read Committed, Repeatable Read, Serializable) prevent dirty reads, non-repeatable reads, phantom reads, lost updates, and write skew."
summary: "Transaction isolation controls what concurrent sessions see via MVCC snapshots. We walk through the five concurrency anomalies, PostgreSQL's Read Committed, Repeatable Read, and Serializable levels, and handling SQLSTATE 40001 retries."
pubDate: '2026-12-23T14:02:00+01:00'
section: db
topic: isolation-levels-and-anomalies
draft: false
---

**Transaction isolation** defines what one running transaction can see of changes made by other concurrent transactions. To isolate sessions without stalling readers behind writers, PostgreSQL uses **MVCC (Multi-Version Concurrency Control)**: instead of overwriting a row in place, each write creates a new row version, and each query reads a consistent **snapshot** of committed versions. Readers do not block writers, and writers do not block readers.

Choosing an isolation level decides *when* PostgreSQL takes that snapshot and which concurrency anomalies it prevents.

## Five concurrency anomalies on our online shop

When two transactions run at the same time against our shop tables, five classic anomalies can appear:

- **Dirty read:** reading another transaction's uncommitted change — such as seeing a stock deduction that later rolls back. PostgreSQL *never* allows dirty reads; even if you request `READ UNCOMMITTED`, PostgreSQL silently runs `READ COMMITTED`.
- **Non-repeatable read:** reading the same row twice inside one transaction and getting different values because another transaction committed an `UPDATE` in between — for example, reading `inventory.quantity_on_hand` for the coffee grinder twice and seeing `5`, then `4`.
- **Phantom read:** running the same filtered query twice — like counting `orders WHERE status = 'paid'` — and seeing extra rows appear because another session committed an `INSERT` in between.
- **Lost update:** two transactions read the same row (say `quantity_on_hand = 5`), compute a new value in application code, and write it back; the second write silently overwrites the first.
- **Write skew:** two transactions read overlapping rows (for instance, checking combined stock across `product_id IN (1, 2)` to enforce a bundle rule), each updates a *different* row, and both commit — breaking the shared invariant even though they never modified the same row.

## PostgreSQL's three real isolation levels

You set an isolation level per transaction with `BEGIN TRANSACTION ISOLATION LEVEL ...` (or `SET TRANSACTION ISOLATION LEVEL ...` before the first query). Internally, PostgreSQL implements three levels:

**`READ COMMITTED` (the default).** Every *statement* gets a fresh snapshot of data committed before that statement starts. Dirty reads are impossible, but non-repeatable reads, phantom reads, lost updates, and write skew can still happen across separate statements in the same transaction.

**`REPEATABLE READ`.** The *entire transaction* shares one snapshot taken at its first query, so a multi-query report over `orders` and `payments` always sees one consistent point in time:

```sql
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;

SELECT count(*) AS paid_orders
FROM orders
WHERE status = 'paid';

SELECT coalesce(sum(amount), 0) AS total_paid
FROM payments;

COMMIT;
```

Because of MVCC snapshots, PostgreSQL's `REPEATABLE READ` is stricter than the SQL standard: it prevents non-repeatable reads, phantom reads, *and* lost updates on the same row. If two `REPEATABLE READ` transactions try to update the same `inventory` row, the second aborts with SQLSTATE `40001` (`could not serialize access due to concurrent update`). Write skew across different rows is still possible.

**`SERIALIZABLE`.** PostgreSQL uses **Serializable Snapshot Isolation (SSI)** to track read/write dependencies across transactions without locking every read, guaranteeing results equivalent to running transactions one after another. If two sessions check combined stock and update different `inventory` rows concurrently:

```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;

SELECT sum(quantity_on_hand)
FROM inventory
WHERE product_id IN (1, 2);

UPDATE inventory
SET quantity_on_hand = quantity_on_hand - 1
WHERE product_id = 1;

COMMIT;
```

PostgreSQL detects the read/write cycle and aborts one transaction with SQLSTATE `40001` (`could not serialize access due to read/write dependencies among transactions`).

## Practical rules for backend developers

- **Keep `READ COMMITTED` as your default.** It suits most everyday API endpoints with low overhead and no surprise serialization failures.
- **Reach for `REPEATABLE READ` on multi-query reports or exports** where every `SELECT` must agree on one consistent snapshot.
- **Always add a retry loop for SQLSTATE `40001`.** Both `REPEATABLE READ` (on concurrent row updates) and `SERIALIZABLE` (on serialization conflicts) signal retryable aborts with `40001`. Catch that code, roll back, and retry the entire transaction from the start.
- **Use explicit locking for hot-row contention.** When many shoppers race to buy the last coffee grinder, row-level locks (`SELECT ... FOR UPDATE`) or optimistic version checks give you predictable control — we will cover locking and preventing oversell in the next article. (Spring's `@Transactional(isolation = ...)` settings live on SpringUniverse.)

## Recap

- PostgreSQL uses **MVCC snapshots** so readers and writers do not block each other, and never allows dirty reads (`READ UNCOMMITTED` behaves as `READ COMMITTED`).
- **`READ COMMITTED`** (default) takes a new snapshot per statement; **`REPEATABLE READ`** takes one snapshot for the whole transaction and prevents non-repeatable reads, phantom reads, and same-row lost updates.
- **`SERIALIZABLE`** (SSI) also catches **write skew** across different rows and tables.
- Whenever you use `REPEATABLE READ` or `SERIALIZABLE`, handle SQLSTATE `40001` by rolling back and retrying the transaction.
- For high-contention single rows like `inventory`, pair transactions with explicit locking strategies (next article).

## Sources

- PostgreSQL Documentation: [13.1. Introduction (MVCC)](https://www.postgresql.org/docs/current/mvcc-intro.html)
- PostgreSQL Documentation: [13.2. Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- CockroachDB Blog: [No Dirty Reads: Everything you always wanted to know about SQL isolation levels](https://www.cockroachlabs.com/blog/sql-isolation-levels-explained/)
- Microsoft Learn: [Describe isolation levels (PostgreSQL)](https://learn.microsoft.com/en-us/training/modules/understand-concurrency-postgresql/3-understand-isolation-levels)
- Data Craze: [Transaction Isolation Levels: What Each One Prevents (and What PostgreSQL Actually Does)](https://datacraze.io/transaction-isolation-levels/)
