---
title: "Multi-tenant data: tenant_id on every query"
description: "How a shared database keeps tenants apart: tenant_id on the rows, no unscoped reads, and a 404 when one tenant asks for another tenant's record."
summary: "In a shared database, every tenant-owned row carries tenant_id, and every query includes it. A lookup by id alone can return another tenant's row, so a cross-tenant read should look like a missing record and return 404."
pubDate: '2027-01-01T10:05:00+01:00'
section: db
topic: multi-tenant-data
draft: false
---

**Multi-tenant data** means one application and, often, one database serve many customers, called **tenants**, while each tenant sees only its own rows. The usual shared-table design adds `tenant_id` to every tenant-owned table. The hard part is not the column. It is making sure no query can forget it.

We extend the shop so several merchant tenants share one PostgreSQL database. Each order belongs to one tenant.

## Put the tenant on the row

```sql
ALTER TABLE orders
    ADD COLUMN tenant_id bigint NOT NULL;

CREATE INDEX orders_tenant_placed
    ON orders (tenant_id, placed_at DESC, order_id DESC);
```

`tenant_id` is part of the identity of the data, not an optional filter for a report. Child tables that are always reached through a parent still need a rule: either they carry `tenant_id` too, or every access goes through a parent query that is already scoped. Carrying the column is easier to audit.

A foreign key can also include the tenant, so an order cannot point at another tenant's customer:

```sql
ALTER TABLE customers
    ADD CONSTRAINT customers_tenant_id_key UNIQUE (tenant_id, customer_id);

ALTER TABLE orders
    ADD CONSTRAINT orders_customer_same_tenant
    FOREIGN KEY (tenant_id, customer_id)
    REFERENCES customers (tenant_id, customer_id);
```

The unique pair is what the composite foreign key needs. Without it, PostgreSQL cannot reference `(tenant_id, customer_id)`.

## No unscoped reads

A query that looks up an order by `order_id` alone is unsafe in a shared table. Ids are unique, so the query returns a row. That row may belong to another tenant.

```sql
-- Unsafe: the id is unique, but the caller may not own this row
SELECT order_id, status
FROM orders
WHERE order_id = 42;

-- Safe: the tenant is part of the lookup
SELECT order_id, status
FROM orders
WHERE tenant_id = 7
  AND order_id = 42;
```

The same rule applies to updates, deletes, lists, and counts. `UPDATE orders SET status = 'paid' WHERE order_id = 42` can change another tenant's order. Add `AND tenant_id = $1` to the statement, and take the tenant from the signed-in session, never from a client-supplied field the user can edit.

Lists should lead with the tenant in the index, as in the composite index above. Article 12's keyset pagination still works: the cursor stays `(placed_at, order_id)`, and the `WHERE` clause adds `tenant_id`.

## Why a cross-tenant read returns 404

If tenant 7 asks for order 42 and that order belongs to tenant 9, the scoped query returns no row. The API should answer **404 Not Found**, not 403 Forbidden.

A 403 tells the caller that the order exists and that they are not allowed to see it. That leaks the existence of another tenant's record. A 404 says only that this tenant has no such order. The same answer covers "never existed" and "belongs to someone else", which is the point.

This is an application rule on top of the query. Article 15 adds PostgreSQL row-level security as a second check, in case a query forgets the tenant. The 404 rule stays in the API either way.

```mermaid
flowchart TD
  Req["GET /orders/42<br/>session tenant 7"] --> Q["SELECT ... WHERE tenant_id = 7<br/>AND order_id = 42"]
  Q -->|row found| Ok["200 and the order"]
  Q -->|no row| Missing["404 Not Found"]
```

## Where the tenant id comes from

Resolve the tenant once, from the authenticated session or token, and pass it into the data layer. Do not accept `tenant_id` from the request body as the authority. A user who can change that field can ask for another tenant's rows.

Background jobs need the same discipline. A job that emails unpaid orders must loop by tenant or include `tenant_id` in the query. A job with no tenant context is an unscoped read.

## Recap

- Put **`tenant_id`** on tenant-owned rows, and keep parent and child rows in the same tenant with a composite foreign key where it helps.
- Every read and write includes the tenant. An id-only lookup is not enough.
- Take the tenant from the session, not from a field the client can change.
- A cross-tenant lookup returns **404**, so the response does not confirm that the other tenant's row exists.
- Row-level security can back this up. It does not replace scoped queries.

## Sources

- OWASP Cheat Sheet Series: [Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html)
- OWASP API Security Top 10 2023: [Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/)
- PostgreSQL Documentation: [Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- RFC 9110: [404 Not Found](https://www.rfc-editor.org/rfc/rfc9110.html#name-404-not-found)
