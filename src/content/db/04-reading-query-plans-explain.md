---
title: "Reading query plans with EXPLAIN"
description: "How to run EXPLAIN and EXPLAIN (ANALYZE, BUFFERS) safely in PostgreSQL, read plan trees and node metrics, recognize core scans and joins, and triage a slow query in 30 seconds."
summary: "A query plan is the step-by-step recipe PostgreSQL builds before running SQL. Learn to read EXPLAIN (ANALYZE, BUFFERS) trees, spot stale statistics and filter waste, and recognize the main scan and join nodes on our online shop."
pubDate: '2026-12-23T12:58:00+01:00'
section: db
topic: reading-query-plans-explain
draft: false
---

A **query plan** is the step-by-step recipe PostgreSQL builds before running a SQL statement. Because SQL states *what* rows you want rather than *how* to fetch them, PostgreSQL's planner estimates the cost of several strategies — which tables to scan, which indexes to use, and how to join them — and picks the cheapest one. `EXPLAIN` prints that chosen plan so you can see what PostgreSQL is doing instead of guessing.

## EXPLAIN vs EXPLAIN (ANALYZE, BUFFERS)

Plain `EXPLAIN` only plans the query without running it, so every number is an estimate. Adding `ANALYZE` actually executes the query and prints real timings and row counts alongside the estimates. Adding `BUFFERS` shows how many 8 KB pages came from PostgreSQL's cache (`shared hit`) versus the OS or disk (`shared read`). PostgreSQL 18 includes `BUFFERS` automatically when you run `ANALYZE`, though writing `EXPLAIN (ANALYZE, BUFFERS)` works across versions.

Because `ANALYZE` really executes the statement, running it on an `UPDATE` or `DELETE` modifies your data. Wrap write statements in a transaction and roll it back:

```sql
BEGIN;
EXPLAIN (ANALYZE, BUFFERS)
UPDATE orders SET status = 'cancelled' WHERE order_id = 5;
ROLLBACK;
```

## Reading the tree and its numbers

A plan is a tree of **nodes**; read it from the most indented nodes outward (bottom-up), because each child feeds rows up to its parent. Here is our shop query joining paid orders with customers:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT o.order_id, c.full_name, o.status
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.status = 'paid';
```

On a fresh shop database, PostgreSQL 18.7 produces:

```text
Hash Join  (cost=22.19..41.59 rows=5 width=72) (actual time=0.034..0.036 rows=2.00 loops=1)
  Hash Cond: (c.customer_id = o.customer_id)
  Buffers: shared hit=2
  ->  Seq Scan on customers c  (cost=0.00..16.80 rows=680 width=40) (actual time=0.008..0.008 rows=4.00 loops=1)
        Buffers: shared hit=1
  ->  Hash  (cost=22.12..22.12 rows=5 width=48) (actual time=0.015..0.016 rows=2.00 loops=1)
        ->  Seq Scan on orders o  (cost=0.00..22.12 rows=5 width=48) (actual time=0.005..0.006 rows=2.00 loops=1)
              Filter: (status = 'paid'::text)
              Rows Removed by Filter: 3
              Buffers: shared hit=1
Planning Time: 0.052 ms
Execution Time: 0.049 ms
```

Focus on five numbers on each node:

- **`cost=startup..total`** — planner estimates in arbitrary cost units: work before the first row is ready, and work to finish all rows. Use it to compare plans, not as milliseconds.
- **`rows` vs `actual rows`** — estimated versus real row count. Above, PostgreSQL estimated `680` customers when only `4` existed because `ANALYZE` had not refreshed table statistics yet. Large gaps mislead the planner; running `ANALYZE` (normally handled by autovacuum) updates those stats.
- **`actual time=first..last`** — real milliseconds per loop. Parent times are cumulative and include their children, so subtract child time to see a node's own cost.
- **`loops`** — how many times the node ran. Both `actual time` and `actual rows` are *per-loop* averages, so multiply by `loops` to get the real total work.
- **`Buffers: shared hit` and `read`** — 8 KB pages served from shared cache (`hit`) versus fetched from OS cache or disk (`read`). Fewer total buffers usually means a faster query.

## The scan and join nodes you see most

Most backend queries rely on four scan types:

- **`Seq Scan`** reads the table end to end — fastest for small tables or queries returning a large share of rows.
- **`Index Scan`** walks a B-tree and fetches each matching row from the heap.
- **`Index Only Scan`** answers the query straight from a covering index without touching the heap when the visibility map marks the page all-visible (Article 3).
- **`Bitmap Index Scan` + `Bitmap Heap Scan`** collects matching row locations from one or more indexes into a bitmap, then reads each heap page once in physical order — efficient for medium-sized result sets.

For combining tables, PostgreSQL chooses among three joins:

- **`Nested Loop`** takes each row from the outer input and probes the inner input (ideally via an index). Fast when the outer side is small; slow when both sides are large without an index.
- **`Hash Join`** builds an in-memory hash table from the smaller input and probes it with the larger one — the default workhorse for medium-to-large equality joins like `orders` and `customers` above.
- **`Merge Join`** walks two inputs already sorted on the join key — great when both sides are large and already ordered by an index or `ORDER BY`.

## A 30-second triage checklist

Suppose `orders` grows to 20,000 rows and we filter by `(customer_id, status, placed_at)`. Running `EXPLAIN (ANALYZE, BUFFERS)` before and after adding Article 3's composite index makes the bottleneck obvious:

```sql
INSERT INTO orders (customer_id, status, placed_at)
SELECT ((g % 4) + 1),
       CASE WHEN g % 10 = 0 THEN 'cancelled' WHEN g % 3 = 0 THEN 'shipped' ELSE 'paid' END,
       '2026-01-01+01'::timestamptz + (g || ' minutes')::interval
FROM generate_series(1, 20000) AS g;
ANALYZE orders;

CREATE INDEX idx_orders_customer_status_placed
    ON orders (customer_id, status, placed_at DESC);
ANALYZE orders;

EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, status, placed_at
FROM orders
WHERE customer_id = 1
  AND status = 'cancelled'
  AND placed_at >= '2026-01-10+01';
```

Before the index, PostgreSQL ran a `Seq Scan` with `Rows Removed by Filter: 19652` and `shared hit=150` (`1.43 ms`). With the index, it switched to a `Bitmap Index Scan` + `Bitmap Heap Scan` touching 58 pages (`0.17 ms`).

When a query is slow, scan the plan with four quick checks:

1. **Find the biggest time jump**, multiplying `actual time` by `loops` and subtracting child times.
2. **Spot heavy `Rows Removed by Filter`** on a `Seq Scan` — a strong hint that a missing or poorly ordered index is forcing PostgreSQL to discard most rows it reads.
3. **Compare estimated `rows` to `actual rows`** — an order-of-magnitude gap points to stale statistics (`ANALYZE`) or correlated columns.
4. **Check `Buffers`** — high `shared hit + read`, or `temp read/written` showing sorts or hashes spilling to disk, tells you where I/O is going.

## Recap

- `EXPLAIN` shows planner estimates only; `EXPLAIN (ANALYZE, BUFFERS)` runs the query and adds real timings, row counts, and page I/O — wrap `UPDATE`/`DELETE` in `BEGIN; ... ROLLBACK;`.
- Read plan trees bottom-up (innermost node first); parent `actual time` includes children, and `actual time`/`rows` are per-loop values that must be multiplied by `loops`.
- Watch for big gaps between estimated `rows` and `actual rows` — stale table statistics (`ANALYZE`) often cause poor plan choices.
- Know the four scans (`Seq`, `Index`, `Index Only`, `Bitmap`) and three joins (`Nested Loop`, `Hash`, `Merge`) to recognize whether PostgreSQL's strategy fits your data size.
- To triage a slow query fast, check the biggest time jump, heavy `Rows Removed by Filter`, estimate mismatches, and high buffer counts.

## Sources

- PostgreSQL Documentation: [14.1. Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
- PostgreSQL Documentation: [EXPLAIN](https://www.postgresql.org/docs/current/sql-explain.html)
- Cybertec: [How to interpret PostgreSQL EXPLAIN ANALYZE output](https://www.cybertec-postgresql.com/en/how-to-interpret-postgresql-explain-analyze-output/)
- Thoughtbot: [Reading a Postgres EXPLAIN ANALYZE Query Plan](https://thoughtbot.com/blog/reading-an-explain-analyze-query-plan)
- pgMustard: [Postgres Execution Plans – Field Glossary](https://www.pgmustard.com/blog/2019/9/17/postgres-execution-plans-field-glossary)
