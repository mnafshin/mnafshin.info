---
title: 'Event Schemas, Schema Registry, and Safe Evolution'
description: 'How to version and evolve event contracts across independent teams using Apache Avro, a Schema Registry, BACKWARD and transitive compatibility modes, expand-and-contract, and CI contract tests.'
summary: 'Pair Apache Avro with a Schema Registry using BACKWARD (or transitive) compatibility to stop schema-driven poison pills before they hit the log, evolve fields safely with defaults and expand-and-contract, and verify semantic expectations with async contract tests in CI.'
pubDate: '2026-12-23T17:00:00+01:00'
section: system-design
topic: sd09
draft: false
---

**Event schemas and a schema registry** turn an event stream into a typed, versioned contract between services. Instead of hoping every team agrees on JSON field names, producers register an **Apache Avro** schema, tag each binary message with a short schema ID, and let the registry block bad changes before they reach the log.

In [SD08](/system-design/sd08-retries-dlq-and-replay/), we sent broken messages—poison pills—to a dead-letter queue. A schema registry stops most schema-driven poison pills before they are ever sent. On **Securities Order Intake**, **Order Intake** emits `OrderAccepted` events that **Booking**, **Risk**, and **Compliance** read. Across 40+ teams, those services ship on their own schedules: **Booking** may deploy on Tuesday while **Compliance** upgrades two weeks later.

## Why Avro and a Schema Registry beat raw JSON

Raw JSON repeats every field name in every message and gives no guardrails when a producer changes a type. **Apache Avro** writes compact binary payloads and separates the **writer's schema** (what **Order Intake** wrote) from the **reader's schema** (what **Booking** expects). At read time, Avro resolves both schemas field by field.

To avoid sending the full schema in every event, the producer registers it in a **Schema Registry** and adds a magic byte plus a 4-byte schema ID to the start of each payload. Consumers fetch that schema once by ID and cache it.

Even better, the registry acts as a gatekeeper. Before **Order Intake** can publish a new version of `OrderAccepted`, the registry checks it against the topic's compatibility rule. Breaking edits fail fast instead of filling consumer DLQs.

```mermaid
flowchart TD
  Prod["Order Intake (Producer)"] -->|"1. Check & register schema"| Reg["Schema Registry<br/>(enforces BACKWARD)"]
  Reg -->|"2. Returns schema_id"| Prod
  Prod -->|"3. Publish [schema_id + Avro bytes]"| Kafka["Kafka: orders.events"]
  Kafka --> Cons["Booking (Consumer)"]
  Cons -->|"4. Fetch writer schema by schema_id"| Reg
  Cons --> Decode["5. Decode using reader schema"]
```

## Compatibility modes and why BACKWARD is the default

A schema registry enforces one of three main modes, and each mode sets the safe deploy order:

| Mode | Guarantee | Upgrade order |
|---|---|---|
| `BACKWARD` (default) | New consumers can read old events | Consumers first, then producers |
| `FORWARD` | Old consumers can read new events | Producers first, then consumers |
| `FULL` | Both backward and forward compatible | Any order |

**`BACKWARD`** is the default for a simple reason: logs keep history. When a new **Booking** or **Risk** build starts—or rewinds to replay yesterday's log—it reads older `OrderAccepted` records with its newer schema. Backward checks guarantee that replay works.

**`FORWARD`** flips the rule so old consumers tolerate new producers. **`FULL`** enforces both ways. Across 40+ independent teams, `FULL` lets services deploy in any order, though it limits edits to optional fields with defaults.

Watch one common trap: plain `BACKWARD` is **non-transitive**. It only checks version 3 against version 2. If **Compliance** replays version 1 from a long-retention topic, a break between version 3 and version 1 can slip past. Turn on **`BACKWARD_TRANSITIVE`** (or **`FULL_TRANSITIVE`**) whenever a topic holds many past schema versions.

## Safe evolution rules in Avro

Suppose **Order Intake** adds an optional `executionVenue` field to `OrderAccepted`:

```json
{
  "type": "record",
  "name": "OrderAccepted",
  "namespace": "com.platform.orders",
  "fields": [
    { "name": "orderId", "type": "string" },
    { "name": "isin", "type": "string" },
    { "name": "quantity", "type": "long" },
    { "name": "executionVenue", "type": ["null", "string"], "default": null }
  ]
}
```

Two rules show up in that last line. First, adding a field is backward-safe only when it has a **default value**, so Avro knows what to fill in for old events that lack `executionVenue`. Second, in an Avro union, the default must match a type in the union—putting `"null"` first pairs cleanly with `"default": null`.

Follow these rules day to day:

- **Safe under `BACKWARD`:** add a field with a default, drop a field consumers no longer read (under `FULL`, only drop fields that had defaults), or widen a scalar type like `int` to `long`.
- **Unsafe in place:** never rename a field directly, never change a type incompatibly (like `string` to `int` or splitting `price` into `amount` and `currency`), and never add a required field with no default.

When you need a breaking change—like replacing a `price` string with `limitAmount` and `currency`—use **expand-and-contract**:

1. **Expand:** add `limitAmount` and `currency` as optional fields with defaults, and have **Order Intake** write both old and new fields.
2. **Migrate:** update **Booking**, **Risk**, and **Compliance** to read the new fields.
3. **Contract:** stop writing `price` and drop it once no active consumer or replay window needs it.

If an event's core meaning changes, publish a new event or topic (`order-accepted-v2`) instead of forcing two clashing shapes onto one stream.

## Contract tests in CI

A schema registry blocks structural breaks at publish time, yet two gaps remain. First, teams want feedback inside a pull request, not during a deploy. Second, schema checks miss **semantic** breaks—like **Order Intake** switching `quantity` from shares to lots, or sending `"xetra"` when **Risk** expects `"XETRA"`.

Close both gaps in CI:

- **Schema checks in pull requests:** run the registry's compatibility API on every `.avsc` edit so bad changes fail the build before merge.
- **Async contract tests (such as Pact for messages):** **Booking**, **Risk**, and **Compliance** store small contracts listing the fields and sample values they need. **Order Intake** checks every consumer contract in its own CI build, catching structural and semantic drift in seconds without a shared staging setup for 40 teams.

With event schemas and contract tests locking down each event's shape, one Part A question remains: how do **Order Intake**, **Booking**, and **Risk** run a multi-step flow—and undo earlier steps if a later one fails—without distributed transactions? We answer that next with **sagas** in SD10.

## Recap

- **Avro plus a Schema Registry** keeps wire payloads small (magic byte + 4-byte schema ID) and stops bad schemas before they turn into DLQ poison pills.
- **`BACKWARD` is the default** so new consumers can always read and replay old events; deploy consumers before producers, and use transitive modes on long-retention topics.
- **Evolve Avro safely** by giving new fields defaults (such as `["null", "string"]` with `null`) and never renaming or retyping fields in place.
- **Use expand-and-contract** (or a new versioned topic) for breaking changes so 40+ teams can upgrade at their own pace.
- **Pair CI schema checks with async contract tests** to catch structural and semantic breaks before merge.

## Sources

- [Confluent Documentation — Schema Evolution and Compatibility for Schema Registry](https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html)
- [Apache Avro 1.12.0 Specification — Schemas and Schema Resolution](https://avro.apache.org/docs/1.12.0/specification/)
- [Pact Documentation — Kafka and Event-Driven Contract Testing](https://docs.pact.io/recipes/kafka)
- [Conduktor — Avro Schema Evolution: Compatibility Guide](https://conduktor.io/blog/schema-evolution-avro-compatibility-guide)
- [SoftwareMill — Contract Testing of the Event-Driven System with Kafka and Pact](https://softwaremill.com/contract-testing-of-the-event-driven-system-with-kafka-and-pact/)
- [Confluent Developer — Schema Compatibility Pattern](https://developer.confluent.io/patterns/event-stream/schema-compatibility/)
