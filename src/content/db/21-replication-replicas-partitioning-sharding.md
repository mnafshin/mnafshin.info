---
title: "Replication, read replicas, partitioning, and sharding"
description: "How a read replica, table partitioning, and sharding split different kinds of database load, and which problems each one does not solve."
summary: "Replication copies a database so reads can scale and a standby can take over. Partitioning splits one table into pieces on the same server. Sharding splits data across servers. Each tool has a different failure mode, and none of them replaces a correct query."
pubDate: '2027-01-01T10:40:00+01:00'
section: db
topic: replication-replicas-partitioning-sharding
draft: false
---

When one PostgreSQL primary is no longer enough, three different splits get confused with each other. **Replication** copies the database. **Partitioning** splits one large table into smaller tables on the same server. **Sharding** splits data across servers. They solve different limits.

## Replication and read replicas

With **streaming replication**, a standby replays WAL from the primary. A **read replica** is a standby that also accepts read-only queries. Catalog pages and reports can read from the replica, which leaves the primary freer for writes.

Replication is usually asynchronous. The primary can commit before the replica has the change. A customer who just updated an address may read the old address from a replica. Reads that must see the writer's own latest commit should go to the primary, or wait until the replica has replayed that commit.

A replica is also not a backup by itself. A bad `DELETE` on the primary is replayed on the replica. Backups and point-in-time recovery are a separate plan.

Failover means promoting a standby to primary. Applications need a new connection target, and any write that the old primary committed but had not yet sent can be lost if failover happens before that WAL arrived. Synchronous replication narrows that window and adds latency. Choose it only where losing a committed write is worse than the extra wait.

## Partitioning: one table, several physical pieces

**Declarative partitioning** splits one logical table into partitions, often by range:

```sql
CREATE TABLE orders (
    order_id    bigint GENERATED ALWAYS AS IDENTITY,
    customer_id bigint NOT NULL,
    status      text NOT NULL,
    placed_at   timestamptz NOT NULL,
    PRIMARY KEY (placed_at, order_id)
) PARTITION BY RANGE (placed_at);

CREATE TABLE orders_2026_12
    PARTITION OF orders
    FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
```

Queries that filter on `placed_at` can skip partitions that cannot match. That is **partition pruning**. A query that filters only on `customer_id` may still visit every partition.

The primary key of a partitioned table must include the partition key. That is why the key above is `(placed_at, order_id)`, not `order_id` alone. Unique rules have the same restriction. Plan the key before the table is large.

Partitioning helps maintenance too. Dropping `orders_2024_01` can remove a month of old orders without a huge `DELETE`. It does not, by itself, add write capacity beyond one server.

## Sharding: data on several servers

**Sharding** places different rows on different database servers. The **shard key** decides where a row lives. `tenant_id` is a natural shard key for the multi-tenant shop: one tenant's orders stay together, and a query that includes `tenant_id` can go to one shard.

A query that does not include the shard key must ask every shard, or look the location up in a directory. Cross-shard joins and transactions are expensive, so the data model should keep the common query on one shard.

Sharding is a last step. First fix the query, the index, the connection pool, and the read path. A replica or a partition is easier to operate than a fleet of primaries.

```mermaid
flowchart TD
  Load["Load grows"] --> Q["Fix query and indexes"]
  Q --> Rep["Read replica for stale-tolerant reads"]
  Rep --> Part["Partition a huge table on one server"]
  Part --> Shard["Shard across servers by tenant_id"]
```

## Recap

- A **read replica** scales reads that can tolerate a short delay. It is not a backup, and it can lag.
- **Partitioning** splits one table on one server. Include the partition key in primary and unique keys.
- **Sharding** splits rows across servers by a shard key. Queries without that key get harder.
- Send read-your-writes traffic to the primary unless you wait for replica replay.
- Try indexes, queries, and replicas before sharding.

## Sources

- PostgreSQL Documentation: [High Availability and Replication](https://www.postgresql.org/docs/current/high-availability.html)
- PostgreSQL Documentation: [Hot Standby](https://www.postgresql.org/docs/current/hot-standby.html)
- PostgreSQL Documentation: [Table Partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
- Microsoft Learn: [Sharding pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding)
