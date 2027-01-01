---
title: "Tenant backfill: adding tenant_id to existing data"
description: "How to add tenant_id to a live table in safe steps: nullable column, batched backfill, NOT NULL only after every row is filled, then the scoped queries and indexes."
summary: "Add tenant_id as a nullable column, backfill it in small batches, and set NOT NULL only after no row is left empty. Switch reads to tenant-scoped queries in the same rollout, and keep the old and new rules compatible until every writer sends the tenant."
pubDate: '2027-01-01T10:15:00+01:00'
section: db
topic: tenant-backfill
draft: false
---

A **tenant backfill** adds `tenant_id` to data that was stored before the shop became multi-tenant. Article 11 covered versioned migrations and zero-downtime schema changes. This article is the data half of that change: filling the new column without locking the table for the whole update, and without serving unscoped reads in the middle.

The shop's `orders` table already has rows. Every order belongs to the original merchant, tenant `1`. Later tenants will arrive with their own ids.

## Expand first, constrain later

Do not add `tenant_id bigint NOT NULL` in one step on a large live table. PostgreSQL would rewrite or scan the table while holding a strong lock, and any writer that does not yet send `tenant_id` would fail.

Use the expand-and-contract order from article 11:

1. Add `tenant_id` as nullable.
2. Deploy writers that set `tenant_id` on new rows.
3. Backfill old rows in batches.
4. Add `NOT NULL`, the foreign key, and the tenant-leading index.
5. Remove any temporary path that still reads without a tenant.

```sql
ALTER TABLE orders
    ADD COLUMN tenant_id bigint;
```

New application code writes `tenant_id` immediately. Old rows stay `NULL` until the backfill reaches them. Reads during this window must treat `NULL` as tenant `1` only if that is actually true for this database. Write that rule down. Do not guess it per query.

## Backfill in small batches

One `UPDATE orders SET tenant_id = 1 WHERE tenant_id IS NULL` can lock many rows and create a long transaction. Update a bounded batch, commit, and repeat.

```sql
UPDATE orders
SET tenant_id = 1
WHERE order_id IN (
    SELECT order_id
    FROM orders
    WHERE tenant_id IS NULL
    ORDER BY order_id
    LIMIT 1000
);
```

`LIMIT` inside a subquery needs a stable order, here `order_id`. Repeat until the update reports zero rows. Keep each batch small enough that normal traffic still gets locks quickly. Article 11's `lock_timeout` still applies to the later `ALTER TABLE` steps.

If different rows belong to different tenants, the backfill needs a source of truth: a mapping table, a customer column, or an export from the old system. Do not invent tenant ids to make the column non-null.

## Constrain only when the data is ready

Check before you tighten the schema:

```sql
SELECT count(*) FROM orders WHERE tenant_id IS NULL;
```

When the count is zero, and writers have been sending `tenant_id` for long enough that a rollback is unlikely, add the constraint. On a large table, add a `CHECK (tenant_id IS NOT NULL) NOT VALID` first, validate it, then set `NOT NULL`, which can use that check. Article 11 describes why `NOT VALID` avoids a long blocking scan at the start.

Then add the foreign key to `tenants` and the index that tenant-scoped lists need:

```sql
CREATE INDEX CONCURRENTLY orders_tenant_placed
    ON orders (tenant_id, placed_at DESC, order_id DESC);
```

`CREATE INDEX CONCURRENTLY` cannot run inside a transaction block. Flyway needs that migration marked accordingly, as article 11 noted.

## Switch the queries in the same rollout

A filled column does nothing until reads use it. Deploy the scoped queries from article 14 before you declare the migration done. During the mixed window, a query can accept `tenant_id = 1 OR tenant_id IS NULL` for the original tenant only, and only until the backfill finishes. Remove that compatibility clause afterwards. Leaving it in place means a future bug that inserts `NULL` becomes visible to tenant 1.

Cross-tenant reads still return 404. The backfill does not change that rule. It only makes the column trustworthy enough to enforce it.

```mermaid
flowchart TD
  Add["Add nullable tenant_id"] --> Write["Writers set tenant_id"]
  Write --> Fill["Backfill NULL rows in batches"]
  Fill --> Check{"Any NULL left?"}
  Check -->|yes| Fill
  Check -->|no| Tight["NOT NULL, foreign key, index"]
  Tight --> Scope["All queries include tenant_id"]
```

## Recap

- Add **`tenant_id` as nullable**, then backfill. Do not start with `NOT NULL` on a live table.
- Update in **small batches** with a stable order, and commit between batches.
- Set `NOT NULL` only after a count shows no empty rows, using the low-lock pattern from article 11.
- Build the tenant-leading index with `CREATE INDEX CONCURRENTLY`.
- Remove compatibility reads that treat `NULL` as a tenant once the backfill is finished.

## Sources

- PostgreSQL Documentation: [ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
- PostgreSQL Documentation: [CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)
- PostgreSQL Documentation: [UPDATE](https://www.postgresql.org/docs/current/sql-update.html)
- Article 11 on this site: [Versioned schema migrations](/db/11-versioned-schema-migrations/)
