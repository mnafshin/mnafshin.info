---
title: 'Read Models and CQRS: A Search Index as the Read Side'
description: 'How to split order writes from order search with a read model: projecting events into a search index, handling duplicates and late events with versions, living with projection lag, and rebuilding the index without downtime.'
summary: 'CQRS uses one model to change data and another to read it. This article projects order events into a search index, guards it with external versions, decides which reads may be stale, and rebuilds the index behind an alias. It also explains when a plain SQL query or replica is the better choice.'
pubDate: '2027-01-01T14:00:00+01:00'
section: system-design
topic: sd14
draft: false
---

**CQRS** (Command Query Responsibility Segregation) means using one model to change data and a different model to read it. The write side protects business rules. The read side, called a **read model**, holds a copy of the data shaped for the questions people ask. The copy can always be thrown away and rebuilt, because the write side stays the source of truth.

In [SD13](/system-design/sd13-resilience-patterns/), we kept one slow peer from taking down **Securities Order Intake**. This article removes a different kind of contention: heavy searches and order writes fighting over one database.

## One table, two very different jobs

Order Intake writes to a normalized `orders` table in Postgres. Each write is small, touches one order, and must respect the version check from [SD12](/system-design/sd12-concurrency-control-across-services/).

The support desk wants something else: "all rejected orders for clients named Meier, in German bank stocks, last quarter, newest first". That query filters on free text, joins client and instrument data owned by other teams, and sorts a large result. Every index you add to make it fast also makes each order write a little slower.

Try the cheaper options first:

1. **A better query or index**, if one or two screens are slow.
2. **A read replica**, if the load is the problem but the table shape is fine.
3. **A separate read model**, if the reads need another shape, another engine, or data from several services.

Martin Fowler warns that for most systems CQRS adds risky complexity, and that it belongs in specific parts of a system rather than the whole. Order search earns it. Client settings do not.

## Feed the read side from events

The write path stays as it was in [SD05](/system-design/sd05-transactional-outbox-and-relay/): one local transaction saves the order and its outbox row, and the relay publishes to `orders.events`. A new consumer, the **projector**, turns those events into search documents.

```mermaid
flowchart TD
  T["Trader: place order"] --> OI["Order Intake<br/>(write model)"]
  OI -->|"one transaction"| PG[("Postgres<br/>orders + outbox")]
  PG -->|"relay"| K["Kafka: orders.events"]
  K --> P["Search projector"]
  P -->|"upsert with version"| ES[("Search index<br/>(read model)")]
  S["Support desk: search"] --> Q["Order Search API"]
  Q --> ES
  PG -.->|"GET one order by ID"| T
```

Do not let Order Intake write to Postgres and the search index in the same request. That is the dual-write problem from [SD04](/system-design/sd04-dual-write-problem/) with a search engine in place of the broker.

CQRS does not require event sourcing, either. Here Postgres stores current state, and events only carry changes to the read side.

## Make the projector safe to repeat

Delivery is at-least-once ([SD06](/system-design/sd06-delivery-guarantees-ordering-partitions/)), so the projector will see duplicates. During retries or a rebuild it can also see an old event after a newer one. Without a guard, a late `OrderAccepted` could overwrite `OrderFilled`, and support would tell a client the wrong thing.

Put the order's version in every event and pass it to the index. In Elasticsearch, that is **external versioning**:

```http
PUT /orders-v3/_doc/ORD-4821?version=7&version_type=external

{ "orderId": "ORD-4821", "status": "FILLED", "clientName": "Meier" }
```

The write succeeds only if version 7 is higher than the stored version. Otherwise Elasticsearch returns `409`. For the projector, that conflict means "already applied", so it counts the event as done and moves on.

This works when each event carries the full document and one source owns the version. If client names come from another service, an order version cannot protect them. Either keep a separate version for each source, or let the projector rebuild the whole document from its own small store before writing.

## Decide which reads may be stale

The read side is always a little behind. The delay is the relay, plus the consumer, plus the index refresh: by default, Elasticsearch refreshes once per second, and only on indexes that were searched in the last 30 seconds. Call the total **projection lag**, and measure it as the time from order commit to searchable document.

Then choose a source for each read:

| Read | Source | Why |
|---|---|---|
| Risk check, cash hold | Owning service's primary store | A stale answer can cost money |
| "Did my order go through?" | Order Intake, by order ID | The trader must see their own write |
| Support search, order history | Search index | Seconds of lag are fine |

For the trader's screen, return the new order in the write response and read single orders by ID from Order Intake. For search results, show an "as of" time so support staff know how fresh the data is. Never let a command trust the index: "cancel all orders in this search result" must recheck each order on the write side.

## Rebuild without downtime

You will rebuild the index. Someone will need a new field, or a projector bug will corrupt documents. Plan for it on day one:

1. Create `orders-v4` next to `orders-v3`.
2. Start a second projector with its own consumer group, so new events reach v4.
3. Backfill history in chunks. If Kafka no longer keeps the full history, read it from Postgres as in [SD11](/system-design/sd11-cdc-bulk-migration-and-backfill/). Versions stop old rows from replacing newer events.
4. Compare counts and sample documents between both indexes.
5. Move the `orders` alias from v3 to v4 in one atomic call. Keep v3 until you trust v4.

If a rebuild feels too risky to run, the index has quietly become a second source of truth.

A trader's order now crosses a request, a relay, a broker, and a projector. When it is missing from search, where did it stop? **SD15** answers that with **the four IDs and distributed tracing**.

## Recap

- **CQRS** splits the model that changes data from the model that reads it. Use it for specific hard reads, not for a whole system.
- **Try an index or a read replica first.** Add a read model when reads need another shape, engine, or several sources.
- **Feed the read model from the outbox and event stream**, never with a second write in the request.
- **Guard each document with a version**, so duplicates and late events cannot move it backwards.
- **Keep risk checks and a trader's own order on the write side**, and measure projection lag for everything else.
- **Practise the rebuild:** new index, backfill, compare, switch the alias.

## Sources

- [Martin Fowler — CQRS](https://martinfowler.com/bliki/CQRS.html)
- [microservices.io (Chris Richardson) — Pattern: Command Query Responsibility Segregation](https://microservices.io/patterns/data/cqrs.html)
- [Microsoft Learn — CQRS pattern (Azure Architecture Center)](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs)
- [Elasticsearch API — Create or update a document (external versioning)](https://www.elastic.co/docs/api/doc/elasticsearch/operation/operation-index)
- [Elastic Docs — Near real-time search](https://www.elastic.co/docs/manage-data/data-store/near-real-time-search)
- [Elastic Docs — Aliases](https://www.elastic.co/docs/manage-data/data-store/aliases)
