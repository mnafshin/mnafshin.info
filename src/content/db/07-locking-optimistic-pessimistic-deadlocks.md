---
title: "Locking: optimistic vs pessimistic, deadlocks, and preventing oversell"
description: "How optimistic locking (version column, HTTP 412), pessimistic row locks (SELECT ... FOR UPDATE, NOWAIT, SKIP LOCKED), conditional updates, and deterministic lock ordering prevent oversell and deadlocks in PostgreSQL."
summary: "Locking coordinates concurrent writes so two transactions do not silently overwrite each other or oversell stock. We walk through optimistic version checks (HTTP 412), SELECT ... FOR UPDATE, conditional inventory updates, and preventing 40P01 deadlocks on our online shop."
pubDate: '2026-12-23T14:30:00+01:00'
section: db
topic: locking-optimistic-pessimistic-deadlocks
draft: false
---

**Locking** coordinates concurrent writes to the same rows so two transactions do not silently overwrite each other or break business rules. Even though PostgreSQL's default `READ COMMITTED` isolation prevents dirty reads, two concurrent requests can still read the same row, decide an edit is valid, and race to write back. Explicit locking — **optimistic** or **pessimistic** — closes that gap.

## Optimistic locking with a version column

Optimistic locking assumes conflicts are rare, so it holds no database lock while a user or API client works. You add an integer `version` column to the table — for example on `products` when staff edit catalog prices.

The client reads the row along with its `version` (say `1`), then sends an update that checks the expected version in `WHERE` and increments it in `SET`:

```sql
ALTER TABLE products ADD COLUMN version integer NOT NULL DEFAULT 1;

UPDATE products
SET price = 54.00,
    version = version + 1
WHERE product_id = 5
  AND version = 1;
```

Inspect the affected row count. `1` row means your update succeeded. `0` rows means someone else already bumped `version` to `2` (or deleted the row). In a REST API, pair `version` with `ETag` and `If-Match` headers and return **HTTP `412 Precondition Failed`** on a mismatch so the client reloads the fresh row instead of silently overwriting another edit.

## Pessimistic locking with SELECT ... FOR UPDATE

Pessimistic locking assumes conflicts are likely, so it acquires a row-level lock up front inside a transaction. Concurrent writers trying to lock or modify that row wait until you `COMMIT` or `ROLLBACK`.

PostgreSQL offers four practical modifiers:

- **`FOR UPDATE`** takes an exclusive row lock, blocking other `UPDATE`, `DELETE`, and `SELECT ... FOR ...` statements on that row.
- **`FOR NO KEY UPDATE`** blocks concurrent updates to the row while still letting foreign-key checks (`FOR KEY SHARE`) on child tables proceed when you are not changing key columns.
- **`NOWAIT`** fails immediately with an error instead of waiting if the row is already locked.
- **`SKIP LOCKED`** skips rows locked by other transactions — the standard PostgreSQL pattern for worker queues claiming pending jobs without blocking one another.

## Preventing oversell on inventory

When two shoppers try to buy the last coffee grinders at the same moment, reading `inventory.quantity_on_hand` in one query and updating it in another under `READ COMMITTED` can oversell stock. PostgreSQL gives you two reliable fixes.

First, lock the `inventory` row up front with `SELECT ... FOR UPDATE`, verify stock in your application, and then deduct it inside the same transaction:

```sql
BEGIN;

SELECT quantity_on_hand
FROM inventory
WHERE product_id = 5
FOR UPDATE;

UPDATE inventory
SET quantity_on_hand = quantity_on_hand - 2
WHERE product_id = 5;

COMMIT;
```

Second — and often cleaner when no extra logic sits between the check and the deduction — combine both into one **conditional `UPDATE`**, backed by our `CHECK (quantity_on_hand >= 0)` constraint from Article 2:

```sql
UPDATE inventory
SET quantity_on_hand = quantity_on_hand - 3
WHERE product_id = 5
  AND quantity_on_hand >= 3
RETURNING quantity_on_hand;
```

PostgreSQL locks the matching row automatically for the statement, re-evaluates `quantity_on_hand >= 3` against the latest committed value, and returns `0` rows when stock is insufficient.

## Deadlocks and how to prevent them

A **deadlock** occurs when two transactions each hold a lock the other is waiting for. Imagine Checkout A locking `inventory` row `product_id = 1` and then requesting `product_id = 2`, while Checkout B locks `product_id = 2` and then requests `product_id = 1`. Neither can proceed.

PostgreSQL's deadlock detector checks for wait cycles (by default after one second) and aborts one transaction with SQLSTATE **`40P01`** (`deadlock detected`) so the other can finish.

The cleanest prevention is deterministic lock ordering: whenever a transaction locks multiple rows, **always lock them in the same sorted order** — for example by `product_id`:

```sql
BEGIN;

SELECT product_id, quantity_on_hand
FROM inventory
WHERE product_id IN (1, 2)
ORDER BY product_id
FOR UPDATE;

COMMIT;
```

Even with consistent ordering, treat SQLSTATE `40P01` like `40001`: roll back and retry the transaction. We will compare when to choose optimistic, pessimistic, or distributed locks per use case in the next article. (JPA's `@Version` and `@Lock` annotations live on SpringUniverse.)

## Recap

- **Optimistic locking** uses a `version` column (`WHERE id = ... AND version = $expected`), holds no DB lock across think time, and returns HTTP `412 Precondition Failed` when `0` rows match.
- **Pessimistic locking** (`SELECT ... FOR UPDATE` / `FOR NO KEY UPDATE`) locks rows up front until `COMMIT` or `ROLLBACK`; `NOWAIT` fails fast and `SKIP LOCKED` powers non-blocking job queues.
- Prevent **oversell** on `inventory.quantity_on_hand` with either `SELECT ... FOR UPDATE` or a single conditional `UPDATE ... WHERE quantity_on_hand >= $qty` backed by a `CHECK` constraint.
- **Deadlocks** happen when transactions lock rows in opposite orders; PostgreSQL aborts one with SQLSTATE `40P01`.
- Always lock multi-row sets in a consistent deterministic order (such as `ORDER BY product_id`) and retry on `40P01`.

## Sources

- PostgreSQL Documentation: [13.3. Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- Encore: [Optimistic vs Pessimistic Locking in Postgres APIs](https://encore.dev/articles/optimistic-vs-pessimistic-locking)
- Cybertec: [Row locks in PostgreSQL](https://www.cybertec-postgresql.com/en/row-locks-in-postgresql/)
- fullstack.school: [Optimistic vs pessimistic locking in Postgres, tested on a checkout](https://fullstack.school/optimistic-vs-pessimistic-locking-postgres/)
