---
title: "Logical replication: the database basis for change data capture"
description: "How PostgreSQL logical replication publishes row changes from the write-ahead log, what a publication and a replication slot do, and why an abandoned slot can fill the disk."
summary: "Logical replication decodes row changes from the write-ahead log and sends them to a subscriber. A publication chooses the tables, and a replication slot remembers how far the consumer has read. Change data capture tools use this mechanism; the architectural pattern lives on the System Design path."
pubDate: '2027-01-01T10:30:00+01:00'
section: db
topic: logical-replication-cdc
draft: false
---

**Logical replication** copies row changes from one PostgreSQL database to a subscriber by decoding the **write-ahead log (WAL)**. The subscriber receives inserts, updates, and deletes as logical changes, not as raw disk pages. **Change data capture (CDC)** tools use this mechanism to stream those changes to other systems. The architecture of CDC, bulk backfill, and cutover is covered in [System Design SD11](/system-design/sd11-cdc-bulk-migration-and-backfill/). This article is the PostgreSQL machinery underneath.

## WAL is already the history of committed changes

Every committed change is written to WAL before PostgreSQL reports success. Physical replication ships WAL records so a standby can replay them. Logical replication decodes those records into row changes for chosen tables.

The primary must be configured to keep enough WAL detail for decoding. In current PostgreSQL, `wal_level` must be `logical` for logical decoding. That setting keeps extra information in WAL, so it is a deliberate operations choice, not a default you flip without checking disk and replicas.

## Publication and subscription

A **publication** names the tables whose changes are sent:

```sql
CREATE PUBLICATION shop_orders
    FOR TABLE orders, order_items;
```

A subscriber creates a **subscription** to that publication. PostgreSQL can do this between two PostgreSQL databases. A CDC connector does a similar job: it creates or uses a replication slot, reads the decoded changes, and writes them somewhere else, often a log such as Kafka.

Updates and deletes need a way to identify the row. The table's **replica identity** is usually the primary key. If a table has no primary key and no other replica identity, updates and deletes cannot be replicated logically. Check this before you promise CDC for a table.

## The replication slot is a bookmark, and a disk risk

A **replication slot** remembers which WAL position a consumer has confirmed. The primary will not recycle WAL that an active slot still needs. That is what lets a consumer disconnect and resume without missing changes.

It is also the failure mode. If the consumer stops and the slot remains, WAL accumulates. Disk fills, and the primary can stop accepting writes. Monitor slot lag, and drop a slot that no consumer will ever use again. PostgreSQL can also limit retained WAL with settings such as `max_slot_wal_keep_size`, which invalidates a slot that falls too far behind rather than filling the disk. An invalidated slot means the consumer must start over from a fresh snapshot.

```sql
SELECT slot_name, active, restart_lsn
FROM pg_replication_slots;
```

## Logical replication is not a backup and not the outbox

A subscriber that applies every change is a copy, not a history you can query for business events by itself. Deletes on the primary delete on the subscriber. For an audit trail or an event stream, consumers still need the event meaning, which is why the outbox table in article 17 stores an explicit event.

Logical replication also does not replace the initial copy. A new subscriber first receives a snapshot of the current rows, then catches up on changes that happened during the snapshot. SD11 describes how a CDC pipeline combines that snapshot with the ongoing stream.

```mermaid
flowchart TD
  Write["Commit on primary"] --> Wal["WAL record"]
  Wal --> Slot["Replication slot bookmark"]
  Slot --> Decode["Logical decoding"]
  Decode --> Sub["Subscriber or CDC consumer"]
  Slot -.->|"consumer stopped"| Disk["WAL retained until disk fills"]
```

## Recap

- **Logical replication** decodes row changes from WAL. Set `wal_level` to `logical` when you need it.
- A **publication** chooses tables. Updates and deletes need a replica identity, usually the primary key.
- A **replication slot** lets a consumer resume, and an abandoned slot can retain WAL until the disk fills.
- CDC tools use this mechanism. Snapshot, backfill, and cutover belong to the System Design article.
- A replicated copy is not an event history. Use an outbox when consumers need business events.

## Sources

- PostgreSQL Documentation: [Logical Replication](https://www.postgresql.org/docs/current/logical-replication.html)
- PostgreSQL Documentation: [Logical Decoding](https://www.postgresql.org/docs/current/logicaldecoding-explanation.html)
- PostgreSQL Documentation: [Replication Slots](https://www.postgresql.org/docs/current/warm-standby.html#STREAMING-REPLICATION-SLOTS)
- Debezium Documentation: [PostgreSQL connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)
