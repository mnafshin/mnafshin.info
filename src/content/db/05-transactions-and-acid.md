---
title: "Transactions and ACID"
description: "How PostgreSQL transactions (BEGIN, COMMIT, ROLLBACK, SAVEPOINT) enforce ACID guarantees with constraints and Write-Ahead Logging (WAL), and why backend developers must keep transactions short."
summary: "A transaction bundles SQL statements into one all-or-nothing unit of work. We walk through Atomicity, Consistency, Isolation, Durability (WAL), savepoints, and keeping transactions short using our online shop."
pubDate: '2026-12-23T13:30:00+01:00'
section: db
topic: transactions-and-acid
draft: false
---

A **transaction** bundles one or more SQL statements into a single unit of work that either succeeds completely or leaves no trace at all. Even when you run a single `INSERT` or `UPDATE` on its own, PostgreSQL wraps it in an implicit **autocommit** transaction that begins, runs, and commits automatically.

When a business action touches several tables — like placing an order in our online shop — autocommit is not enough. If your application crashed right after inserting into `orders` and before decrementing `inventory`, you would leave behind an order that never reserved stock. To prevent half-finished work, you start an explicit transaction with `BEGIN`, finish with `COMMIT` so every change becomes permanent together, or cancel with `ROLLBACK`:

```sql
BEGIN;

INSERT INTO orders (customer_id, status)
VALUES (4, 'pending')
RETURNING order_id;

INSERT INTO order_items (order_id, product_id, quantity, unit_price)
VALUES (6, 5, 2, 59.00);

UPDATE inventory
SET quantity_on_hand = quantity_on_hand - 2
WHERE product_id = 5;

COMMIT;
```

Every database transaction is described by four guarantees known as **ACID**: Atomicity, Consistency, Isolation, and Durability.

## Atomicity: all or nothing (and savepoints)

**Atomicity** means a transaction cannot half-succeed. If the inventory update fails — because stock ran out, a client disconnected, or the server crashed — PostgreSQL undoes the `orders` and `order_items` inserts too.

PostgreSQL enforces this strictly with an **aborted transaction state**. Once any statement inside a transaction errors, PostgreSQL ignores every subsequent command (`current transaction is aborted, commands ignored until end of transaction block`) until you `ROLLBACK`:

```sql
BEGIN;

INSERT INTO orders (customer_id, status) VALUES (4, 'pending');

UPDATE inventory
SET quantity_on_hand = quantity_on_hand - 10
WHERE product_id = 5;
-- ERROR: new row for relation "inventory" violates check constraint "inventory_quantity_on_hand_check"

ROLLBACK;
```

If you want to undo only *part* of a transaction and keep going, place a **`SAVEPOINT`** before a risky step. Rolling back to that savepoint discards only the work after it, leaving the outer transaction alive. Once you no longer need a savepoint, you can free it with `RELEASE SAVEPOINT`; use savepoints sparingly rather than inside tight loops, because each one adds subtransaction overhead:

```sql
BEGIN;

INSERT INTO orders (customer_id, status) VALUES (4, 'pending');
SAVEPOINT before_optional_item;

INSERT INTO order_items (order_id, product_id, quantity, unit_price)
VALUES (6, 1, 1, 12.00);

ROLLBACK TO SAVEPOINT before_optional_item;

INSERT INTO order_items (order_id, product_id, quantity, unit_price)
VALUES (6, 3, 2, 8.50);

COMMIT;
```

## Consistency: from one valid state to another

**Consistency** means every committed transaction moves the database from one valid state to another.

Database constraints from Article 2 — `PRIMARY KEY`, `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, and `CHECK (quantity_on_hand >= 0)` — enforce structural rules automatically on every write. Multi-row business invariants, such as making sure a `payments` row matches the sum of its `order_items`, are still your application's job; grouping the related writes inside one transaction ensures no one ever commits half of an invariant.

## Isolation: hiding half-finished work

**Isolation** controls what concurrent sessions see while your transaction is still in flight. While Jonas's order transaction is running, another shopper checking `inventory` should not see his uncommitted stock deduction — and if his transaction rolls back, no other query should ever have acted on it.

Stricter isolation prevents subtle concurrency bugs, at the cost of extra coordination. We will examine PostgreSQL's isolation levels and the anomalies they stop in the next article.

## Durability: surviving crashes with WAL

**Durability** guarantees that once `COMMIT` returns success, your changes survive a process crash or power loss.

PostgreSQL delivers durability through **Write-Ahead Logging (WAL)**. Before confirming a `COMMIT`, PostgreSQL appends compact change records sequentially to the WAL and flushes them to disk. Sequential appends are much faster than scattering random writes across table and index files, so PostgreSQL can update those data pages lazily in the background. If the server crashes before those pages hit disk, PostgreSQL replays the WAL on startup to recover every committed transaction.

## Keep transactions short

An open transaction holds row locks and ties up a database connection from your pool until it finishes. Never hold a database transaction open across an external HTTP call — such as charging a card at a payment gateway. If the gateway stalls for ten seconds, your connection sits idle holding locks on `inventory` and `orders`, blocking other shoppers from checking out.

Keep each transaction focused on fast, local database work, commit it, and talk to outside services outside the transaction boundary. (We will cover coordinating database commits with outbound messages using an outbox table in Season 3; Spring's `@Transactional` mechanics live on SpringUniverse.)

## Recap

- A transaction groups SQL statements into an all-or-nothing unit of work with `BEGIN`, `COMMIT`, and `ROLLBACK`; standalone statements run in implicit autocommit transactions.
- **Atomicity** undoes partial work on failure; after an error, PostgreSQL puts the transaction in an aborted state until you `ROLLBACK` (or `ROLLBACK TO SAVEPOINT`).
- **Consistency** pairs database constraints (`CHECK`, `UNIQUE`, foreign keys) with application invariants executed inside one transaction.
- **Isolation** hides uncommitted work from concurrent sessions (covered in detail in Article 6), and **Durability** flushes sequential Write-Ahead Log (WAL) records before confirming `COMMIT`.
- Keep transactions short — never hold one open across an external network call like a payment gateway.

## Sources

- PostgreSQL Documentation: [3.4. Transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- PostgreSQL Documentation: [28.1. Write-Ahead Logging (WAL)](https://www.postgresql.org/docs/current/wal-intro.html)
- PostgreSQL Documentation: [SAVEPOINT](https://www.postgresql.org/docs/current/sql-savepoint.html)
- Neon PostgreSQL Tutorial: [PostgreSQL Transaction](https://neon.com/postgresql/tutorial/transaction)
- EnterpriseDB: [How to work with PostgreSQL transactions](https://www.enterprisedb.com/postgres-tutorials/how-work-postgresql-transactions)
- CockroachDB Docs: [Transactions](https://www.cockroachlabs.com/docs/stable/transactions.html)
