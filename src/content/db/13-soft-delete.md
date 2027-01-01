---
title: "Soft delete: hide a row without losing its history"
description: "How a deleted_at column, partial unique indexes, and filtered queries hide a row from the app while keeping orders, audits, and foreign keys intact."
summary: "Soft delete marks a row as deleted instead of removing it, so history and references survive. Every read must filter the flag, unique rules must ignore deleted rows, and a hard delete still needs a retention rule."
pubDate: '2027-01-01T10:00:00+01:00'
section: db
topic: soft-delete
draft: false
---

A **soft delete** marks a row as deleted and leaves it in the table. The application stops showing it, but the row, its key, and the rows that point at it stay in place. A **hard delete** is the ordinary `DELETE`: the row is gone, and foreign keys decide what happens next.

We continue with the online shop. Customers place orders, and staff sometimes need to hide a product that should no longer be sold. Removing the product row would either fail, because `order_items` still points at it, or erase the history of what was sold.

## Why a hard delete is often the wrong first move

Article 2 already showed the foreign-key choice. `orders.customer_id` refuses to delete a customer who still has orders. `order_items` uses `ON DELETE CASCADE`, which is right for a line that means nothing without its order, and wrong for a product that appears on past invoices.

A hard delete also throws away facts you may still need: who sold the item, what the price was, and which orders used it. Recreating the same product later gives it a new identity, so reports split one product into two.

Soft delete keeps the identity. The cost is that "deleted" becomes a state your queries must understand.

## Mark the row, then filter every read

Add a timestamp. `NULL` means the row is live. A value means it was hidden at that time.

```sql
ALTER TABLE products
    ADD COLUMN deleted_at timestamptz;

UPDATE products
SET deleted_at = now()
WHERE product_id = 5
  AND deleted_at IS NULL;
```

The `AND deleted_at IS NULL` guard makes a second delete a no-op instead of moving the timestamp. Restoring the product is the reverse update: set `deleted_at` back to `NULL`.

The dangerous part is not the update. It is every later `SELECT`. A query that forgets the filter shows the hidden product again:

```sql
SELECT product_id, name, price
FROM products
WHERE deleted_at IS NULL
ORDER BY product_id;
```

Put that filter in one place the application always uses, such as a view or a repository method, and do not rely on each caller to remember it. Admin screens that must see deleted rows should say so explicitly.

## Unique rules must ignore hidden rows

Suppose `products.sku` is unique. After product 5 is soft-deleted, inserting a new product with the same SKU fails, because the hidden row still occupies the unique key. A normal unique constraint cannot say "unique among live rows only".

A **partial unique index** can:

```sql
CREATE UNIQUE INDEX products_sku_live
    ON products (sku)
    WHERE deleted_at IS NULL;
```

Only rows with `deleted_at IS NULL` enter the index, so a live SKU stays unique and a deleted SKU can be reused. Drop the old table-wide unique constraint if one exists, or the old rule still wins.

The same idea applies to customer email if you soft-delete customers: uniqueness should cover live accounts, not tombstones.

## Soft delete changes joins and counts

An order line that points at a soft-deleted product should still load the product name for the invoice. That read must *not* filter `deleted_at`. Catalog reads must filter it. Those are two different questions, and one global filter cannot answer both.

Counts drift the same way. `SELECT count(*) FROM products` includes hidden rows. A dashboard that says "products for sale" needs `WHERE deleted_at IS NULL`. Write the meaning into the query, not into a habit.

Foreign keys still see the hidden row, which is what you want: past order lines keep pointing at a real product. New order lines should check that the product is still live before insert. The database will not do that for you, because the foreign key only checks that the row exists.

## When to hard-delete instead

Soft delete is not free retention. Hidden rows still occupy space, still appear in backups, and still hold personal data. If the law or the customer asks you to erase a person, a `deleted_at` flag is not erasure.

Use a hard delete when the row has no dependents and no history value, or after a retention job has copied what must be kept and removed the rest. Use soft delete when other rows still need the identity, and pair it with a later purge for rows that are old enough and unused.

```mermaid
flowchart TD
  Req["Hide product 5"] --> Soft["SET deleted_at"]
  Soft --> Live["Catalog queries<br/>WHERE deleted_at IS NULL"]
  Soft --> Hist["Invoice queries<br/>may still read the row"]
  Soft --> Later["Retention job<br/>hard-deletes when safe"]
```

## Recap

- **Soft delete** sets `deleted_at` and keeps the row. **Hard delete** removes it.
- Filter live reads in one shared place. Admin and history reads must opt in to seeing hidden rows.
- Replace a table-wide unique rule with a **partial unique index** so deleted values can be reused.
- Foreign keys still see hidden rows. New writes must check that the parent is live.
- Soft delete is not erasure. Plan a retention rule for rows that must eventually disappear.

## Sources

- PostgreSQL Documentation: [Partial Indexes](https://www.postgresql.org/docs/current/indexes-partial.html)
- PostgreSQL Documentation: [CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)
- PostgreSQL Documentation: [Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- Brandur Leach: [Soft deletion probably isn't worth it](https://brandur.org/soft-deletion)
