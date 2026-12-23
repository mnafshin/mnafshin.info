---
title: "Versioned schema migrations (Flyway) and zero-downtime changes"
description: "How Flyway versioned migrations, expand-and-contract rollouts, lock_timeout, CREATE INDEX CONCURRENTLY, and NOT VALID constraints enable safe zero-downtime PostgreSQL schema changes."
summary: "Versioned schema migrations track ordered, immutable SQL files in flyway_schema_history. Learn how expand-and-contract, lock_timeout, CREATE INDEX CONCURRENTLY, and NOT VALID constraints keep rolling deploys online."
pubDate: '2026-12-23T16:30:00+01:00'
section: db
topic: versioned-schema-migrations
draft: false
---

A **versioned schema migration** is an immutable, numbered SQL file stored alongside your application code that moves a database from one known schema version to the next. Tools like **Flyway** track which files have already run in a metadata table (`flyway_schema_history`) along with each file's version number, execution timestamp, and checksum.

## How versioned migrations work (the Flyway model)

In Flyway's convention, each schema change lives in its own ordered SQL file — for example `V1__create_shop_tables.sql`, `V2__add_orders_indexes.sql`, and `V3__add_order_currency.sql`. On startup or during deployment, Flyway checks `flyway_schema_history`, verifies the checksums of already-applied files, and runs only the newer versions in order.

Two rules keep environments predictable:

- **Never edit an already-applied migration.** Changing a file that has already run in staging or production breaks Flyway's checksum validation and leaves environments out of sync.
- **Prefer forward-fix migrations over down-migrations.** Rolling back a schema change in production is rarely safe once new rows have been written — dropping a column deletes live data. When something goes wrong, ship a new numbered migration (`V4__...`) that moves the schema safely forward.

(For Spring Boot integration with Flyway and `JdbcClient`, see SpringUniverse's [JdbcClient and Flyway](/spring/jdbcclient-and-flyway/).)

## Why rolling deploys break naive DDL

In a rolling deployment, old and new versions of our online shop run side by side against the same PostgreSQL database for several minutes. If a migration renames `customers.full_name` to `display_name` or drops a column in one step, every still-running old instance immediately fails with `column does not exist`.

The second trap is **lock queueing**. Even a fast `ALTER TABLE` acquires an `ACCESS EXCLUSIVE` lock on the table. If one slow reporting query currently holds a shared read lock on `orders`, the `ALTER TABLE` waits in line — and *every* new `SELECT`, `INSERT`, and `UPDATE` from checkout traffic queues behind the waiting `ALTER TABLE`, turning a one-millisecond schema change into a site-wide outage.

## Expand-and-contract on our online shop

To change a live schema without breaking running instances, split incompatible changes across three small releases using **expand-and-contract**:

1. **Expand:** add the new nullable column (or new table) while keeping the old column untouched. Old and new code both work.
2. **Dual-write and backfill:** deploy code that writes both columns (reading the new column with a fallback to the old one), then backfill existing rows in small batches so you never hold one giant transaction or lock the whole table:

```sql
ALTER TABLE customers ADD COLUMN display_name text;

UPDATE customers
SET display_name = full_name
WHERE customer_id IN (
    SELECT customer_id
    FROM customers
    WHERE display_name IS NULL
    ORDER BY customer_id
    LIMIT 1000
);
```

3. **Contract:** once the backfill is complete and every old app instance is gone, enforce any `NOT NULL` or `CHECK` rule, switch reads exclusively to the new column, and drop the old column in a final migration.

## Four PostgreSQL zero-downtime DDL habits

Four PostgreSQL techniques prevent almost every migration outage:

- **Set `lock_timeout` before `ALTER TABLE`.** If the migration cannot grab its lock within a couple of seconds, fail fast and retry rather than stalling live checkout traffic behind a lock queue.
- **Use `ADD COLUMN ... DEFAULT` confidently on modern PostgreSQL.** Since PostgreSQL 11, adding a column with a non-volatile default is an instant metadata-only operation — no table rewrite:

```sql
SET lock_timeout = '2s';

ALTER TABLE orders
    ADD COLUMN currency char(3) NOT NULL DEFAULT 'EUR';
```

- **Build indexes with `CREATE INDEX CONCURRENTLY`.** A plain `CREATE INDEX` blocks writes for the entire build. Adding `CONCURRENTLY` lets inserts and updates keep running while PostgreSQL builds the index (note that `CONCURRENTLY` must run outside a transaction block):

```sql
CREATE INDEX CONCURRENTLY idx_orders_placed_at
    ON orders (placed_at);
```

- **Add constraints in two steps with `NOT VALID` + `VALIDATE CONSTRAINT`.** `ADD CONSTRAINT ... NOT VALID` grabs a brief lock only to record the rule for *new* rows without scanning the table. `VALIDATE CONSTRAINT` then checks existing rows under a lighter `SHARE UPDATE EXCLUSIVE` lock that allows concurrent reads and writes:

```sql
SET lock_timeout = '2s';

ALTER TABLE orders
    ADD CONSTRAINT orders_placed_at_not_future
    CHECK (placed_at <= now() + interval '1 day') NOT VALID;

ALTER TABLE orders
    VALIDATE CONSTRAINT orders_placed_at_not_future;
```

## Recap

- **Versioned migrations** (like Flyway's `V1__...`, `V2__...`) track applied SQL files and checksums in `flyway_schema_history`; never edit applied migrations, and fix mistakes with forward migrations.
- Rolling deploys run old and new code together, so incompatible changes need **expand-and-contract** (expand → dual-write + batched backfill → contract).
- Always set a short **`lock_timeout`** before `ALTER TABLE` so a waiting `ACCESS EXCLUSIVE` lock never piles live traffic behind it.
- Use **`CREATE INDEX CONCURRENTLY`** (outside a transaction) to avoid blocking writes, and **`ADD CONSTRAINT ... NOT VALID`** followed by **`VALIDATE CONSTRAINT`** to avoid full-table-scan exclusive locks.
- In PostgreSQL 11+, `ADD COLUMN ... DEFAULT` with a non-volatile default is instant and metadata-only.

## Sources

- PostgreSQL Documentation: [ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
- PostgreSQL Documentation: [CREATE INDEX (CONCURRENTLY)](https://www.postgresql.org/docs/current/sql-createindex.html)
- Redgate Flyway Documentation: [Versioned migrations](https://documentation.red-gate.com/fd/versioned-migrations-273973333.html)
- GoCardless Engineering: [Zero-downtime Postgres migrations — the hard parts](https://gocardless.com/blog/zero-downtime-postgres-migrations-the-hard-parts)
- Goose Documentation: [Zero-downtime changes](https://pressly.github.io/goose/guides/zero-downtime/)
- Devya Solutions: [Zero-Downtime Postgres Migrations: Expand/Contract and lock_timeout](https://www.devya.dev/blogs/zero-downtime-postgres-migrations-expand-contract-field-notes)
