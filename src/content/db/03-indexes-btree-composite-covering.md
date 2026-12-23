---
title: "Indexes: B-tree, composite, covering, and why an index isn't used"
description: "How B-tree, composite, and covering (INCLUDE) indexes speed up PostgreSQL queries, why foreign keys need manual indexes, and the common reasons PostgreSQL skips an index."
summary: "An index is a sorted lookup structure that lets PostgreSQL skip full-table scans. We add B-tree, composite, covering (INCLUDE), and expression indexes to our online shop and see why the planner sometimes skips an index."
pubDate: '2026-12-23T12:15:00+01:00'
section: db
topic: indexes-btree-composite-covering
draft: false
---

An **index** is a separate, sorted lookup structure that points to rows in a table. Without one, PostgreSQL reads the table from start to finish — a **sequential scan** — to find matching rows. With one, it follows a short tree straight to the rows you need.

Indexes are not free. Every `INSERT`, `UPDATE`, or `DELETE` has to update the table and every index that touches the changed columns, and each index takes disk and cache space. You index the columns your queries actually filter, join, or sort on — not every column in the table.

## B-tree indexes and what PostgreSQL creates for you

PostgreSQL's default index is a **B-tree** (balanced tree). Think of a sorted directory in a few levels: a root page, branch pages, and leaf pages holding sorted key values plus pointers to rows in the table's **heap** (its main storage). Because leaf entries stay in order, one B-tree handles equality (`=`), ranges (`<`, `<=`, `>`, `>=`, `BETWEEN`), `ORDER BY`, and prefix searches.

PostgreSQL creates a unique B-tree index automatically behind every `PRIMARY KEY` and `UNIQUE` constraint. In our online shop, `customers(customer_id)`, `customers(email)`, `products(sku)`, and `order_items(order_id, product_id)` are already indexed.

It does *not* automatically index the pointing column of a foreign key. As we noted in the previous article, `orders.customer_id` has no index by default. Whenever a customer opens their order history — or you delete a customer and PostgreSQL checks whether any orders still reference them — it has to scan `orders`. Adding one takes a single statement:

```sql
CREATE INDEX idx_orders_customer_id
    ON orders (customer_id);
```

## Composite indexes and column order

A **composite** (multicolumn) index sorts entries by the first column, breaks ties by the second, and then by the third — like a directory sorted by last name, then first name.

Suppose our shop's order-history page fetches one customer's paid orders from a date onward, newest first:

```sql
CREATE INDEX idx_orders_customer_status_placed
    ON orders (customer_id, status, placed_at DESC);

SELECT order_id, status, placed_at
FROM orders
WHERE customer_id = 1
  AND status = 'paid'
  AND placed_at >= '2026-05-01+02'
ORDER BY placed_at DESC;
```

Two rules govern column order:

- **Leftmost-prefix rule.** This index serves queries filtering on `(customer_id)`, on `(customer_id, status)`, or on all three columns. It is far less helpful for `WHERE status = 'paid'` alone or `WHERE placed_at >= '2026-05-01+02'` alone, because matching rows are scattered across every customer. (PostgreSQL 18 added *skip scan*, which can jump across a small number of distinct leading values, so a skipped low-cardinality column can sometimes still use the index — but you should still design the order around your leading filters.)
- **Equality first, range second.** Put `=` columns (`customer_id`, `status`) before range or sort columns (`placed_at`). Once a range opens up, values of any column to its right are no longer grouped together in the tree.

Notice that once `idx_orders_customer_status_placed` exists, the single-column `idx_orders_customer_id` is redundant because `(customer_id)` is already its leftmost prefix. Dropping redundant indexes keeps writes lean.

## Covering indexes and index-only scans

In a regular **index scan**, PostgreSQL finds matching pointers in the index and then jumps to the table's **heap** to fetch the other columns in `SELECT`. On a busy table, those random heap lookups are often the slowest step.

When every column a query needs is already inside the index, PostgreSQL can run an **index-only scan** and skip the heap. You do not have to make extra columns part of the sort key — attach them with `INCLUDE` so they are stored only in the leaf pages as payload:

```sql
CREATE INDEX idx_orders_customer_placed_cover
    ON orders (customer_id, placed_at DESC)
    INCLUDE (status);

SELECT placed_at, status
FROM orders
WHERE customer_id = 1
ORDER BY placed_at DESC;
```

One PostgreSQL detail is worth knowing: row visibility (which transactions can see a row) lives in the heap, not the index. PostgreSQL tracks all-visible heap pages in a **visibility map** maintained by `VACUUM`. When a page's bit is set, the index-only scan skips the heap completely; otherwise it checks the heap for that page.

## Why PostgreSQL might not use your index

When an index goes unused, it comes down to two reasons: PostgreSQL *chooses* not to use it because a sequential scan is cheaper, or it *cannot* use it for the way the query is written.

- **Small tables or low selectivity.** On our five-row `orders` table, reading one heap page sequentially beats walking a B-tree and jumping to the heap. The same holds on a million-row table if `WHERE status = 'paid'` matches half the rows: reading the table in order is cheaper than hundreds of thousands of random lookups.
- **Wrapping an indexed column in a function.** The unique index on `customers(email)` stores raw text, not its lowercase form. A query with `WHERE lower(email) = 'lena@example.com'` cannot seek into it — and as we saw in the previous article, plain `UNIQUE` lets both `Lena@Example.com` and `lena@example.com` into the table. A unique **expression index** solves both lookup and case-insensitive uniqueness at once:

```sql
CREATE UNIQUE INDEX idx_customers_lower_email
    ON customers (lower(email));

SELECT customer_id, full_name
FROM customers
WHERE lower(email) = 'lena@example.com';
```

- **Leading wildcards in `LIKE`.** A B-tree is sorted from the start of the string, so `LIKE '%tea%'` has no prefix to seek to.
- **Type mismatches and wrong column order.** Comparing a `text` column to an integer, or filtering only on the trailing column of a composite index, prevents a clean seek.

To check whether PostgreSQL actually picked your index — sequential scan, index scan, or index-only scan — put `EXPLAIN` in front of the query. We will read query plans in detail in the next article.

## Recap

- An index speeds up reads by keeping sorted pointers to table rows, at the cost of extra storage and slower writes.
- PostgreSQL auto-indexes `PRIMARY KEY` and `UNIQUE` columns, not foreign keys — index high-traffic FK columns like `orders.customer_id` yourself.
- In a composite index, match leftmost prefixes and put equality (`=`) columns before range or `ORDER BY` columns.
- A covering index (`INCLUDE`) lets PostgreSQL answer a query with an index-only scan, avoiding heap lookups when the visibility map is up to date.
- PostgreSQL skips an index when a sequential scan is cheaper (small table or low selectivity) or when the query blocks a seek (functions like `lower(email)` without an expression index, leading `%` wildcards, or type mismatches).

## Sources

- PostgreSQL Documentation: [11.2. Index Types](https://www.postgresql.org/docs/current/indexes-types.html)
- PostgreSQL Documentation: [11.3. Multicolumn Indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
- PostgreSQL Documentation: [11.9. Index-Only Scans and Covering Indexes](https://www.postgresql.org/docs/current/indexes-index-only-scans.html)
- PostgreSQL Documentation: [11.7. Indexes on Expressions](https://www.postgresql.org/docs/current/indexes-expressional.html)
- Use The Index, Luke!: [Concatenated Indexes](https://use-the-index-luke.com/sql/where-clause/the-equals-operator/concatenated-keys)
- Crunchy Data: [Indexing (B-Tree Indexes)](https://www.crunchydata.com/developers/playground/btree-indexes)
- pgMustard: [Why isn't Postgres using my index?](https://www.pgmustard.com/blog/why-isnt-postgres-using-my-index)
