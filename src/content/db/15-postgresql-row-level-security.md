---
title: "PostgreSQL row-level security as defence in depth"
description: "How row-level security policies restrict which rows a database role can read or write, why the application must still set the tenant, and why table owners bypass the policy unless you force it."
summary: "Row-level security lets PostgreSQL hide rows that a policy does not allow. It is a second check behind tenant-scoped queries, not a replacement for them. The app sets the tenant for the transaction, and the table owner must not be the role the app uses, or the policy is skipped."
pubDate: '2027-01-01T10:10:00+01:00'
section: db
topic: postgresql-row-level-security
draft: false
---

**Row-level security (RLS)** is a PostgreSQL feature that adds a hidden condition to queries on a table. A **policy** says which rows a role may see or change. Article 14 required every query to include `tenant_id`. RLS is defence in depth: if one query forgets the tenant, the database still refuses to return another tenant's rows.

RLS does not know your tenants by itself. The application must tell the database which tenant the current transaction is for.

## Turn the policy on

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY orders_tenant_isolation ON orders
    USING (tenant_id = current_setting('app.tenant_id')::bigint)
    WITH CHECK (tenant_id = current_setting('app.tenant_id')::bigint);
```

`USING` filters rows that already exist, for `SELECT`, `UPDATE`, and `DELETE`. `WITH CHECK` validates rows written by `INSERT` and `UPDATE`. If you omit `WITH CHECK`, PostgreSQL uses the `USING` expression for new rows too. Writing both makes the rule obvious.

With the policy enabled and no matching policy for a role, PostgreSQL returns no rows. That default is deny, which is what you want. A missing policy should not mean "see everything".

## Set the tenant for this transaction only

`current_setting('app.tenant_id')` reads a custom setting. Set it at the start of the request's transaction, and make it local so it cannot leak to the next borrower of a pooled connection:

```sql
BEGIN;
SELECT set_config('app.tenant_id', '7', true);
SELECT order_id, status
FROM orders
WHERE order_id = 42;
COMMIT;
```

The third argument, `true`, means `SET LOCAL`: the value lasts until the transaction ends. Article 10 warned that pooled connections are reused. A session-level `SET` that survives `COMMIT` can hand tenant 7's context to tenant 9's next request. Transaction pooling in PgBouncer makes that even sharper, because the connection may change between transactions. `SET LOCAL` inside the transaction is the safe pattern.

If `app.tenant_id` was never set, `current_setting` without `missing_ok` raises an error. That failure is better than silently reading with an empty tenant. Do not catch it and continue.

## The table owner bypasses RLS

By default, the table owner and superusers bypass row-level security. If the application connects as the role that owns `orders`, the policy does nothing. Create a separate application role that does not own the tables, and grant it only the rights it needs.

```sql
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
```

`FORCE ROW LEVEL SECURITY` makes the policy apply to the table owner as well. It does not apply to superusers or to roles with `BYPASSRLS`. Migrations and admin tools that must see every tenant should use a separate role, on purpose, and not the role the web app uses.

## RLS does not replace scoped queries

Keep `WHERE tenant_id = $1` in the application SQL. RLS is the backstop. Relying on RLS alone makes every query's meaning depend on a session setting that is easy to forget to set, and it makes `EXPLAIN` and debugging harder to read.

RLS also does not replace the 404 rule from article 14. A scoped query plus RLS still returns no row for another tenant's order. The API should still answer 404.

Policies can leak information through error messages or timing if a user can cause a unique violation on a hidden row. Treat that as a reason to keep writes tenant-scoped, not as a reason to skip RLS.

```mermaid
flowchart TD
  App["Request sets app.tenant_id<br/>with SET LOCAL"] --> Sql["Query still includes tenant_id"]
  Sql --> Rls["RLS policy checks the same tenant"]
  Rls --> Rows["Only this tenant's rows"]
```

## Recap

- **RLS** adds a policy so PostgreSQL hides rows the current role must not see.
- `USING` filters existing rows. `WITH CHECK` validates inserted and updated rows.
- Set `app.tenant_id` with **`SET LOCAL`** inside the request transaction so pooled connections do not leak tenant context.
- The table owner bypasses RLS unless you `FORCE` it. The app role should not own the tables and should not be a superuser.
- Keep tenant filters in the queries. RLS is the second check.

## Sources

- PostgreSQL Documentation: [Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- PostgreSQL Documentation: [CREATE POLICY](https://www.postgresql.org/docs/current/sql-createpolicy.html)
- PostgreSQL Documentation: [set_config](https://www.postgresql.org/docs/current/functions-admin.html)
- OWASP Cheat Sheet Series: [Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html)
