---
title: "Integration testing against a real database"
description: "Why database tests should run against the same engine as production, what to assert in SQL, and how an isolated database per test run keeps migrations, constraints, and queries honest."
summary: "An integration test against a real PostgreSQL database catches SQL, constraint, and migration mistakes that an in-memory substitute hides. Give each run its own database, apply the real migrations, and assert the rows and errors the application depends on."
pubDate: '2027-01-01T10:25:00+01:00'
section: db
topic: integration-testing-real-database
draft: false
---

An **integration test against a real database** runs your SQL, migrations, and constraints on the same engine production uses. For this series that engine is PostgreSQL. An in-memory stand-in can be useful for a narrow unit test, but it does not share PostgreSQL's types, locking, partial indexes, or error codes.

The Spring-specific wiring — Testcontainers 2 and `@ServiceConnection` — lives on [SpringUniverse](/spring/testcontainers-and-service-connection/). Here the subject is the database side of the test.

## What a real engine catches

Several rules in this series exist only because PostgreSQL enforces them:

- A foreign key rejects an order for a missing customer.
- A partial unique index allows a SKU to be reused only after a soft delete.
- `SELECT ... FOR UPDATE` blocks a second transaction.
- `CHECK` constraints reject an unknown order status.
- A Flyway migration either applies cleanly or fails.

A test that mocks the repository never sees those failures. A test against H2 may see different ones. If production runs PostgreSQL, the test that claims "this query is correct" should run on PostgreSQL.

## Give the test its own database

Each test run should start from a known schema and known data. The usual pattern is a disposable PostgreSQL instance, or at least a disposable database, created for the run and dropped afterwards. Apply the same migrations the application uses, in order. Do not hand-build a simplified schema that has drifted from production.

Seed only the rows the test needs. A test about keyset pagination inserts a few orders with known `placed_at` values and asserts the next page. A test about tenant isolation inserts two tenants and asserts that tenant 7 cannot read tenant 9's order.

Clean up between tests, or wrap each test in a transaction that rolls back. Rollback is fast, but it hides behavior that only appears after commit, such as a constraint checked at commit time or a second connection that must see the committed row. Use commit when the test is about visibility between connections.

## Assert the database result, not only the HTTP status

A useful database test checks the row:

```sql
SELECT status, tenant_id
FROM orders
WHERE order_id = 42;
```

And it checks the failure. Inserting a duplicate live SKU should raise a unique violation, SQLSTATE `23505`. A cross-tenant read should return no row, and the API test above it should see 404. If the test only checks that "the call succeeded", a query that forgot `tenant_id` can still pass.

Test the migration too. Start from an empty database, run every migration, and fail the build if Flyway reports a checksum mismatch or a pending script. A migration that works only on a database that already has manual changes is not a migration.

## Keep the test honest about time and concurrency

`now()` and `timestamptz` make order-dependent tests flaky if two inserts land in the same instant and the query has no tie-breaker. Insert explicit timestamps, as the pagination article did.

Concurrency tests need two connections. One connection cannot show a lock wait against itself in the way production does. Open a second session, start the conflicting statement, and assert that it waits or fails with the error your code handles, such as `55P03` for `NOWAIT`.

```mermaid
flowchart TD
  Start["Start disposable PostgreSQL"] --> Migrate["Run real migrations"]
  Migrate --> Seed["Insert the rows this test needs"]
  Seed --> Act["Run the application SQL"]
  Act --> Assert["Assert rows, counts, and SQLSTATE"]
  Assert --> Drop["Drop the database"]
```

## Recap

- Run database integration tests on **PostgreSQL** when production does.
- Use the **real migrations** and a disposable database, not a hand-copied schema.
- Assert rows and **SQLSTATE** errors, not only a success status.
- Use two connections when the test is about locking or commit visibility.
- Spring's Testcontainers setup is covered separately; the database assertions stay the same.

## Sources

- PostgreSQL Documentation: [PostgreSQL Error Codes](https://www.postgresql.org/docs/current/errcodes-appendix.html)
- Testcontainers: [Getting started](https://testcontainers.com/getting-started/)
- Martin Fowler: [IntegrationTest](https://martinfowler.com/bliki/IntegrationTest.html)
- Flyway Documentation: [Migrations](https://documentation.red-gate.com/flyway/flyway-concepts/migrations)
