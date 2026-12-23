---
title: "Pagination: offset vs cursor/keyset, whitelisted sorting, sparse fields"
description: "How offset pagination, keyset cursors, whitelisted sorting, and sparse fields shape fast, stable list endpoints in PostgreSQL."
summary: "Pagination returns an ordered query one page at a time. Compare LIMIT/OFFSET with keyset cursors, whitelist sort keys, and return only the columns a list needs."
pubDate: '2026-12-23T21:35:00+01:00'
section: db
topic: pagination-sorting-sparse-fields
draft: false
---

**Pagination** means returning an ordered query a page at a time instead of all at once. An API slices a sorted result into bounded pages so a list of orders stays fast to compute, small on the wire, and easy for a client to scroll through.

Two styles dominate: **offset pagination** (`LIMIT` and `OFFSET`) and **cursor** or **keyset pagination** (seek past the last row you already returned). Sorting and the columns you return belong to the same design, because both change how much work each page costs.

## Offset pagination: simple pages, growing cost

Offset pagination asks PostgreSQL to skip the first *N* rows of an ordered result, then return the next page:

```sql
SELECT order_id, placed_at, status
FROM orders
ORDER BY placed_at DESC, order_id DESC
LIMIT 2 OFFSET 2;
```

It's easy, and it lets a client jump straight to page *N* by computing `OFFSET = (N - 1) * page_size`. The catch is that PostgreSQL still has to produce and discard those skipped rows. The first page is cheap; a page far down the list walks past every earlier row before it returns the next few. Deep pages get slower roughly in proportion to how far you skip.

Offset pages also **drift** while the shop is live. If a new order is inserted at the top between two requests, every later row shifts down by one: the client can see the same order twice, or miss one entirely. And page-number UIs often add a `COUNT(*)` over the whole filtered set just to show "page 3 of 240", which can cost as much as the page query itself.

Always pair `LIMIT` with an `ORDER BY` that is unique. Without a stable order, "the next 20 rows" is undefined, and different plans can return different subsets.

## Cursor pagination: seek past the last row

**Keyset pagination** remembers the sort keys of the last row on the previous page and asks for rows that come strictly after that position. For newest-first orders, sort by `placed_at` and break ties with the unique `order_id`:

```sql
SELECT order_id, placed_at, status
FROM orders
WHERE (placed_at, order_id) < ('2026-06-11 21:30:00+02', 4)
ORDER BY placed_at DESC, order_id DESC
LIMIT 21;
```

The comparison `(placed_at, order_id) < (...)` is a **row-value comparison**: PostgreSQL compares the first column, and only if those values tie does it compare the second. That matches `ORDER BY placed_at DESC, order_id DESC`, so the next page starts exactly where the previous one ended. A composite index on `(placed_at DESC, order_id DESC)` lets PostgreSQL seek to that position instead of scanning from the start of the table. On a tiny table the planner may still choose a sequential scan, which is fine; the win shows up once there are many pages.

Ask for **one extra row** (`LIMIT 21` for a page size of 20). On our five-row sample the extra rows simply aren't there, so the query returns the remaining older orders. If 21 rows come back, drop the extra one and set `has_next` to true. If 20 or fewer come back, you're on the last page. You don't need `COUNT(*)` to know whether another page exists.

At the API, don't expose the raw keys if you'd rather keep the contract stable. Encode `placed_at` and `order_id` into an **opaque cursor** token and decode it on the next request. Keyset pages don't support jumping to "page 47", which is the trade-off for stable, index-friendly scrolling. Inserts *before* the cursor don't shift later pages the way offset does; a row inserted *after* the cursor can still appear on a later page, which is usually what a newest-first feed wants.

## Whitelisted sorting

Clients often send `?sort=placed_at&dir=desc`. Bind parameters cannot stand in for a column name or for `ASC` / `DESC`, so teams sometimes concatenate the sort field into the SQL string. That is a SQL injection risk, and an unexpected column can force a full-table sort that no index supports.

Map each allowed sort key through a fixed **allowlist** to a known column and direction, and reject anything else. Keep the allowlist aligned with indexes you actually have. Whatever the client picks, append the unique tie-breaker (`order_id`) so the order is deterministic and keyset pagination can continue from the last row.

## Sparse fields

List endpoints rarely need every column. `SELECT *` pulls unused columns, including large values stored out of line (TOAST), across the network and into your application.

Let the client ask for the fields it needs, but only from an allowlist, and select just those columns:

```sql
SELECT order_id, status, placed_at
FROM orders
ORDER BY placed_at DESC, order_id DESC
LIMIT 3;
```

Fewer columns means a smaller response. If every selected column is already in the index, PostgreSQL can sometimes answer with an **index-only scan** and skip the table heap, as in Article 3. Always include the columns that make up the cursor, even if the client didn't ask for them, or you can't build the next cursor.

## Recap

- **Offset pagination** (`LIMIT` / `OFFSET`) is simple and can jump to a page number, but deep pages scan and discard earlier rows, and live inserts can duplicate or skip orders.
- **Keyset pagination** seeks past the last seen `(placed_at, order_id)` with a row-value comparison, stays cheap on deep pages, and uses `page_size + 1` to report `has_next` without `COUNT(*)`.
- Sort by a deterministic order and always add a unique tie-breaker such as `order_id`; back that order with a matching composite index.
- Never concatenate a client sort field into SQL. Map it through an allowlist of indexed columns and directions.
- Return only allowlisted **sparse fields**, and keep the cursor columns in the select list.

## Sources

- PostgreSQL Documentation: [7.6. LIMIT and OFFSET](https://www.postgresql.org/docs/current/queries-limit.html)
- PostgreSQL Documentation: [9.26. Row and Array Comparisons](https://www.postgresql.org/docs/current/functions-comparisons.html)
- Use The Index, Luke!: [We need tool support for keyset pagination](https://use-the-index-luke.com/no-offset)
- Sequin: [Keyset Cursors, Not Offsets, for Postgres Pagination](https://blog.sequinstream.com/keyset-cursors-not-offsets-for-postgres-pagination/)
- Cybertec: [Pagination and the problem of the total result count](https://www.cybertec-postgresql.com/en/pagination-problem-total-result-count/)
