---
title: "Connection pools"
description: "Why PostgreSQL connections are expensive, how to size connection pools across a fleet, how to catch idle-in-transaction leaks with pg_stat_activity and timeouts, and when to add PgBouncer in transaction mode."
summary: "A connection pool reuses a bounded set of warm PostgreSQL connections. We cover connection overhead, small-pool fleet math, timeout and leak defenses, and app-side pools vs PgBouncer transaction pooling."
pubDate: '2026-12-23T16:00:00+01:00'
section: db
topic: connection-pools
draft: false
---

A **connection pool** is a bounded set of pre-opened database connections that your application borrows for a query or transaction and returns when done. Instead of opening and tearing down a fresh PostgreSQL connection on every HTTP request, requests share a small, steady group of warm connections.

## Why PostgreSQL connections are expensive

Opening a new PostgreSQL connection takes a TCP handshake, TLS negotiation, authentication, and forking a dedicated OS backend process. Every open connection reserves memory, increases context switching when many queries run at once, and makes internal snapshot tracking heavier.

Because of that cost, PostgreSQL's default `max_connections` (`100`) is a safety ceiling, not a target to fill. You can check the limit and inspect current session states with `pg_stat_activity`:

```sql
SHOW max_connections;

SELECT state, count(*)
FROM pg_stat_activity
WHERE datname = current_database()
GROUP BY state;
```

## Sizing a pool smaller than you expect

Developers often configure 50 or 100 connections per service instance assuming more connections mean higher throughput. In reality, once active queries exceed PostgreSQL's CPU cores and disk I/O capacity, extra connections spend their time context-switching and waiting on locks. As HikariCP's pool-sizing benchmarks show, a small pool — often 10 to 20 connections per app instance — regularly outperforms a huge one.

Always do the **fleet math** across every caller sharing the database:

`pool_size × app_instances + background_workers + migrations < max_connections`

Suppose our online shop runs 6 checkout API instances, 2 fulfillment workers, and occasional migration or admin sessions against a PostgreSQL server with `max_connections = 100`. Giving each API instance a pool of 20 (`6 × 20 = 120`) will reject connections during a traffic spike. Setting each API pool to 10 (`6 × 10 = 60`) leaves safe headroom for workers, migrations, and troubleshooting.

## Timeouts and connection leaks

A pool protects PostgreSQL only when borrowed connections come back quickly. Three habits prevent pool exhaustion:

- **Fail fast when the pool is full.** Set a short connection-acquire timeout (for example 2 to 5 seconds) in your app pool so a saturated database fails fast instead of piling up hundreds of stuck HTTP requests.
- **Never hold a connection across external I/O.** As we covered in Article 5, calling a slow payment gateway while holding an open transaction pins a pooled connection idle for the entire HTTP call. Ten slow card charges can drain a 10-connection pool and stall every other shopper.
- **Catch `idle in transaction` leaks and runaway queries.** A connection abandoned mid-transaction holds locks and blocks `VACUUM`. You can spot leaked sessions in `pg_stat_activity`:

```sql
SELECT pid, state, now() - xact_start AS xact_age, left(query, 60) AS query
FROM pg_stat_activity
WHERE datname = current_database()
  AND state = 'idle in transaction';
```

Configure `statement_timeout` and `idle_in_transaction_session_timeout` (on the database role, database, or inside a transaction) so PostgreSQL cancels runaway queries and abandoned transactions automatically:

```sql
BEGIN;

SET LOCAL statement_timeout = '5s';
SET LOCAL idle_in_transaction_session_timeout = '15s';

SELECT order_id, status
FROM orders
WHERE customer_id = 1;

COMMIT;
```

## App-side pools vs external proxies (PgBouncer)

An **app-side pool** lives inside each application process and works well for a modest number of instances. When you scale to dozens of replicas, many microservices, or bursty serverless functions, even small per-process pools add up past `max_connections`.

An external **connection pooler** such as **PgBouncer** sits in front of PostgreSQL and multiplexes thousands of client connections onto a small pool of real PostgreSQL backend processes. Two pooling modes matter most to backend code:

- **Session pooling** assigns one PostgreSQL backend to a client for the lifetime of its connection. Every PostgreSQL feature works unchanged, but multiplexing is limited.
- **Transaction pooling** assigns a PostgreSQL backend only while a transaction is active and returns it to the pool on `COMMIT` or `ROLLBACK`. Multiplexing is much higher, with one important rule: **do not rely on session-level state**. Plain `SET`, temporary tables, and session advisory locks (`pg_advisory_lock`) can leak to another client or disappear between transactions. Use transaction-scoped `SET LOCAL` and `pg_try_advisory_xact_lock` (Article 8) instead.

(Framework-specific pool configuration, such as HikariCP properties in Spring Boot, lives on SpringUniverse.)

## Recap

- A **connection pool** reuses a bounded set of warm PostgreSQL connections instead of paying TCP/TLS/auth/process-fork overhead on every request.
- Keep pools **smaller than you expect** and verify the fleet math: `pool_size × app_instances + workers + migrations < max_connections`.
- Set a short pool acquire timeout, never hold a connection across external HTTP calls, and guard PostgreSQL with `statement_timeout` and `idle_in_transaction_session_timeout`.
- Inspect `pg_stat_activity` to spot `idle in transaction` leaks before they exhaust the pool.
- Add **PgBouncer** when many app replicas or serverless functions outgrow direct connections; under **transaction pooling**, replace session-level `SET` and advisory locks with `SET LOCAL` and `pg_try_advisory_xact_lock`.

## Sources

- PostgreSQL Documentation: [19.3. Connections and Authentication](https://www.postgresql.org/docs/current/runtime-config-connection.html)
- PostgreSQL Documentation: [19.11. Client Connection Defaults](https://www.postgresql.org/docs/current/runtime-config-client.html)
- PgBouncer Documentation: [Features (Pooling Modes)](https://www.pgbouncer.org/features.html)
- HikariCP Wiki: [About Pool Sizing](https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing)
- Cybertec: [Connection pooling with PgBouncer in PostgreSQL](https://www.cybertec-postgresql.com/en/pgbouncer-types-of-postgresql-connection-pooling/)
- Neon Docs: [Connection pooling](https://neon.com/docs/connect/connection-pooling)
