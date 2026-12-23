---
title: "ORM concepts: persistence context, dirty checking, lazy loading, and N+1"
description: "Framework-agnostic ORM concepts for backend developers: object-relational impedance mismatch, Identity Map, Unit of Work and dirty checking, lazy vs eager loading, fixing N+1 queries, and when to use plain SQL."
summary: "An ORM bridges relational tables and in-memory object graphs. We unpack Identity Map, Unit of Work and dirty checking, lazy vs eager loading, the N+1 problem with PostgreSQL SQL fixes, and when plain SQL is the better tool."
pubDate: '2026-12-23T15:30:00+01:00'
section: db
topic: orm-concepts
draft: false
---

An **Object-Relational Mapper (ORM)** translates between rows in relational tables and objects in your application's memory, generating SQL on your behalf. It bridges the **object-relational impedance mismatch**: relational databases store flat tables linked by foreign keys and identify rows by primary key, while application code builds nested object graphs and compares objects by memory reference.

Every mainstream ORM — Hibernate/JPA, SQLAlchemy, Entity Framework, or Prisma — builds on the same small set of patterns. Knowing those concepts lets you predict the SQL your ORM sends to PostgreSQL instead of treating it as a black box.

## Identity Map, persistence context, and dirty checking

Full-featured ORMs wrap each transaction in a session workspace (often called a **persistence context** or **Unit of Work**) with two core jobs:

- **Identity Map:** maintains a per-session map from `(table, primary_key)` to one in-memory object. If two methods inside the same request load `customers` row `1` (`Lena Fischer`), the ORM returns the exact same instance rather than two conflicting copies, and skips a duplicate database query.
- **Unit of Work and dirty checking:** tracks every object you load, create, or modify during the transaction. At flush or commit time, the ORM compares each tracked object against its original snapshot — **dirty checking** — and emits only the `INSERT`, `UPDATE`, and `DELETE` statements required. Many ORMs also batch similar statements — sending fifty `order_items` inserts in one network round trip instead of fifty separate calls — which dramatically reduces latency.

Because dirty checking inspects every tracked object in memory, loading thousands of rows into one session burns CPU and RAM. For read-only endpoints, disable tracking or fetch lightweight projections instead.

## Lazy vs eager loading and the N+1 problem

When an `Order` object holds a list of `OrderItem` objects, the ORM decides *when* to query `order_items`:

- **Eager loading** fetches related rows immediately alongside the parent, usually via a `JOIN` or an extra query. Marking every relationship eager by default quickly backfires, because loading a single order drags in customers, items, products, and payments even when an endpoint only needs the order status.
- **Lazy loading** leaves the collection as a placeholder and queries the database only when your code first reads it.

Lazy loading is a sensible default — fetching one order should not drag in half the database — until you loop over a list of orders and read each order's items. That creates the **N+1 query problem**: 1 query for `N` orders plus `N` separate queries for their items:

```sql
-- Query 1: load matching orders
SELECT order_id, customer_id, status, placed_at
FROM orders
WHERE status IN ('paid', 'shipped')
ORDER BY order_id;

-- Queries 2..N+1: one extra query per order_id (1, then 2, then 3...)
SELECT order_id, product_id, quantity, unit_price
FROM order_items
WHERE order_id = 1;
```

With 3 orders in our sample shop, 4 round trips feel instant. With 200 orders in production, 201 network round trips ruin latency even when every query hits an index.

Two patterns fix N+1 cleanly:

- **Join fetch with an explicit projection:** fetch only the columns your screen needs in a single query:

```sql
SELECT o.order_id, o.status, i.product_id, i.quantity, i.unit_price
FROM orders o
JOIN order_items i ON i.order_id = o.order_id
WHERE o.status IN ('paid', 'shipped')
ORDER BY o.order_id, i.product_id;
```

- **Batch loading (2 queries total):** load the orders first, then fetch all matching items in one second query using `ANY(ARRAY[...])` — especially helpful when loading multiple child collections without duplicating parent rows:

```sql
SELECT order_id, product_id, quantity, unit_price
FROM order_items
WHERE order_id = ANY(ARRAY[1, 2, 3])
ORDER BY order_id, product_id;
```

Projections help even without N+1: selecting only the columns a view displays avoids dragging wide rows over the network and registering unnecessary entities for dirty checking.

## When an ORM shines vs when to write plain SQL

**ORMs shine** on everyday CRUD and write-side domain flows: loading a single order, checking invariants, updating a handful of rows, and letting Unit of Work emit parameterized SQL safely.

**Plain SQL shines** on reporting queries (`GROUP BY`, window functions, CTEs), hot read paths where you want full control over query plans (Article 4), and **bulk updates** — cancelling 10,000 expired pending orders belongs in one SQL statement rather than loading 10,000 objects into memory:

```sql
UPDATE orders
SET status = 'cancelled'
WHERE status = 'pending'
  AND placed_at < '2026-07-01+02';
```

Most production backends use both: an ORM for write-side entity workflows and plain SQL (or projections) for reports and bulk changes. For Hibernate and Spring Data JPA implementation details, see SpringUniverse on [entities, repositories, and derived queries](/spring/entities-repositories-and-derived-queries/) and [relationships, N+1, projections, and paging](/spring/relationships-n-plus-one-projections-and-paging/).

## Recap

- An **ORM** bridges the object-relational impedance mismatch between relational tables/foreign keys and in-memory object graphs.
- A **persistence context** combines an **Identity Map** (one object per row per session) with **Unit of Work / dirty checking** (tracking changes and flushing SQL at commit).
- **Lazy loading** avoids over-fetching by default, but looping over related collections triggers the **N+1 query problem** — fix it with a single `JOIN`, a 2-query `ANY(ARRAY[...])` batch, and explicit column projections.
- Use an ORM for standard CRUD and write-side invariants; switch to **plain SQL** for reporting, hot read paths, and bulk updates.

## Sources

- Martin Fowler: [Unit of Work (PoEAA)](https://martinfowler.com/eaaCatalog/unitOfWork.html)
- Martin Fowler: [Identity Map (PoEAA)](https://martinfowler.com/eaaCatalog/identityMap.html)
- Martin Fowler: [OrmHate](https://martinfowler.com/bliki/OrmHate.html)
- PlanetScale: [What is the N+1 Query Problem and How to Solve it?](https://planetscale.com/blog/what-is-n-1-query-problem-and-how-to-solve-it)
- OpenReplay: [When an ORM Is the Wrong Tool](https://blog.openreplay.com/orm-wrong-tool/)
