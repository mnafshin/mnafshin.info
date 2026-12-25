---
title: 'Change Data Capture, Bulk Migration, and Backfill'
description: 'How to stream database changes with log-based CDC, run safe incremental backfills, bridge acquired legacy systems with ETL and anti-corruption layers, and manage eventual consistency trade-offs.'
summary: 'Stream committed row changes from the database transaction log with Debezium and Kafka Connect, pair live CDC with chunked watermarked backfills for history, wrap legacy or acquired tables behind an anti-corruption layer, and keep eventual consistency out of strong-consistency paths.'
pubDate: '2026-12-23T19:00:00+01:00'
section: system-design
topic: sd11
draft: false
---

**Change data capture (CDC)** streams row inserts, updates, and deletes straight from a database's transaction log into an event log. Instead of rewriting an older app to publish events, a connector reads committed changes asynchronously and forwards them to downstream systems.

With [SD10](/system-design/sd10-sagas-and-long-running-workflows/), we closed Part A on communication and workflows. Now we start Part B on data integration and reliability. Return to **Securities Order Intake**. Suppose our firm acquires a smaller brokerage. Its legacy system stores client trades in `legacy_orders` and `legacy_positions` tables on PostgreSQL. We need to mirror those tables into our search, reporting, and analytics stores without rewriting the legacy app.

## Log-based CDC vs polling and domain events

Teams often try **query-based CDC** first: a scheduled job runs `SELECT * FROM legacy_orders WHERE updated_at > ?`. Polling is easy to start, but it has three major flaws. It misses hard `DELETE` rows, it needs a trusted timestamp column on every table, and frequent queries add extra load to the source database.

**Log-based CDC** avoids those traps. A connector such as **Debezium** on **Apache Kafka Connect** reads the database's own replication stream—the write-ahead log (WAL) in PostgreSQL or the `binlog` in MySQL. Because the database already writes that log for crash recovery, CDC adds very little load, captures deletes cleanly, and keeps exact commit order.

Log-based CDC still has one key catch: **encapsulation**. Raw table events expose internal column names and layouts. If a team renames a column, downstream readers can break. Separate two cases:

- **Services you own and actively change:** emit domain events through a **transactional outbox** ([SD05](/system-design/sd05-transactional-outbox-and-relay/)) with versioned schemas ([SD09](/system-design/sd09-event-schemas-and-schema-registry/)).
- **Legacy or acquired databases you cannot easily edit:** use log-based CDC on the source tables, then translate raw row events before sharing them.

## Bulk migration, initial snapshots, and incremental backfill

Live CDC only sees writes that happen *after* the connector starts. Transaction logs do not hold five years of history. To fill our search and reporting stores, we must pair **historical backfill** with **live log streaming**.

A classic **initial snapshot** copies the whole table in one pass before streaming starts. On a large `legacy_orders` table, a blocking snapshot can hold locks, grow WAL disk usage, or force a full restart if a worker fails halfway through.

Modern pipelines solve this with **incremental (watermarked) snapshots**, made popular by Netflix's DBLog and built into Debezium. The connector splits the table into primary-key chunks and reads one chunk at a time while live WAL streaming keeps running. Around each chunk, it writes open and close **watermark** markers to a signal table:

```json
{
  "id": "backfill-legacy-orders-2026-12",
  "type": "execute-snapshot",
  "data": {
    "data-collections": ["public.legacy_orders"],
    "type": "incremental"
  }
}
```

If a live update changes a row inside the current chunk window, the watermark tells the connector to keep the newer live event and drop the stale snapshot row. You can pause, resume, or re-run chunks without locking out live trades.

```stepwalk
sd11-cdc-watermark
```

On the sink side, make every loader **idempotent** ([SD07](/system-design/sd07-idempotency-end-to-end/)). Upsert by primary key and check a source commit position (such as the WAL LSN or row version) so a resumed backfill never writes duplicates or overwrites a newer row with older history. Deep online DDL and table-locking mechanics stay on the Database channel; here we focus on the cross-service integration contract.

```mermaid
flowchart TD
  DB[("legacy_orders DB")] -->|"1. Chunked historical snapshot"| CDC["Debezium + Kafka Connect"]
  DB -->|"2. Live WAL / binlog stream"| CDC
  CDC --> Raw["Raw CDC Topic<br/>(legacy schema)"]
  Raw --> ACL["Anti-Corruption Layer<br/>(map to domain model)"]
  ACL --> Domain["Domain Topic: orders.events"]
  Domain --> Sink["Search & Reporting Stores"]
```

## Acquisitions and ETL as architecture

During an acquisition, **batch ETL and CDC** are not throwaway scripts. They are a real architectural bridge.

If forty product teams read raw Debezium topics from `legacy_orders`, every team becomes tied to the acquired firm's schema. Instead, place an **anti-corruption layer (ACL)** right after Kafka Connect. A small translator maps legacy status codes and flat columns into your platform's canonical Avro events (`OrderSynced`, `PositionUpdated`).

This pattern supports step-by-step legacy replacement:

1. **Mirror first:** backfill old rows with an incremental snapshot and stream live writes via CDC.
2. **Translate once:** turn raw table rows into clean domain events in the ACL so new services never see legacy columns.
3. **Carve out over time:** move one feature at a time off the legacy monolith while CDC keeps both systems in sync until the old app can retire.

## Eventual consistency trade-offs

Log-based CDC is asynchronous by design. Between a commit in `legacy_orders`, WAL capture in Debezium, Kafka Connect delivery, and sink indexing, there is always **replication lag**—usually milliseconds, but seconds or minutes during a heavy backfill or traffic spike.

That lag means a user or analyst can see a **stale read** right after a write. Good architecture draws a clear line between safe and unsafe places for lag:

- **Eventual consistency fits:** search indexes, client portfolio reports, analytics warehouses, audit mirrors, and acquired-data feeds.
- **Strong consistency is required:** pre-trade risk checks, cash or margin holds, and live order-book state. Keep those reads on the owning service's primary database.

Track connector lag, WAL disk usage (so a stalled connector never fills the source disk), and dead-letter sinks for bad rows. When multiple services must write to shared state safely under contention, CDC alone is not enough—we cover cross-service concurrency control with optimistic and distributed locks next in **SD12**.

## Recap

- **Log-based CDC** (Debezium + Kafka Connect) reads database transaction logs with low source impact, captures deletes, and preserves commit order, unlike query polling.
- **Protect encapsulation:** use transactional outbox events for services you own, and reserve raw table CDC for legacy or acquired databases you cannot easily change.
- **Pair incremental snapshots with live streaming** so large backfills run in resumable primary-key chunks without blocking live traffic, backed by idempotent sink upserts.
- **Treat ETL and CDC as an architectural bridge** during acquisitions by placing an anti-corruption layer between raw legacy table events and platform consumers.
- **Match consistency to the use case:** accept eventual consistency for search, reporting, and analytics, while keeping risk checks and cash holds strongly consistent.

## Sources

- [Debezium Documentation — Architecture](https://debezium.io/documentation/reference/stable/architecture.html)
- [Debezium Documentation — Sending Signals and Incremental Snapshots](https://debezium.io/documentation/reference/stable/configuration/signalling.html)
- [Confluent — What Is Change Data Capture (CDC)?](https://www.confluent.io/learn/change-data-capture/)
- [Gunnar Morling — "Change Data Capture Breaks Encapsulation". Does it, though?](https://www.morling.dev/blog/change-data-capture-breaks-encapsulation-does-it-though/)
- [Martin Fowler (Ian Cartwright, Rob Horn, James Lewis) — Patterns of Legacy Displacement: Event Interception](https://martinfowler.com/articles/patterns-legacy-displacement/event-interception.html)
