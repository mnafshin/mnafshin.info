---
title: 'Sagas and Long-Running Workflows'
description: 'How to coordinate multi-service workflows without distributed database locks using sagas, compensating transactions, choreography vs orchestration, and semantic locks for isolation.'
summary: 'Coordinate multi-service workflows without two-phase commit by pairing local transactions with idempotent compensating actions, choosing orchestration once flows exceed a few steps, and guarding against missing isolation with semantic locks like PENDING and RESERVED.'
pubDate: '2026-12-23T18:00:00+01:00'
section: system-design
topic: sd10
draft: false
---

**A saga** runs a multi-service workflow as a chain of local database transactions. When a later step fails, the saga runs **compensating transactions** to undo earlier steps at the business level. Each service commits its own database right away instead of holding cross-service locks with two-phase commit (2PC).

In [SD09](/system-design/sd09-event-schemas-and-schema-registry/), we locked down event contracts with Avro and a Schema Registry. Now we tie Part A together on **Securities Order Intake**. Filling a client order crosses four services: **Order Intake**, **Cash/Margin Reservation**, **Exchange Routing**, and **Booking/Settlement**. Each service owns its own database. If **Exchange Routing** rejects an order after **Cash/Margin Reservation** already held the funds, no database rollback can span both services. A saga handles that failure cleanly.

## Local transactions, compensations, and step types

A database rollback erases work before commit. A **compensating transaction** is a new local commit that reverses the business effect of an earlier step. When **Exchange Routing** rejects an order, **Cash/Margin Reservation** does not delete the hold row. It writes a release entry that frees the cash and keeps a full audit trail.

Grouping saga steps into three types makes failure paths easy to reason about:

- **Compensatable steps** run before the point of no return and have an undo action. Creating a pending order in **Order Intake** and holding funds in **Cash/Margin Reservation** are compensatable.
- **The pivot step** is the go/no-go point. Here, **Exchange Routing** accepting the order on the venue is the pivot. If it fails, the saga runs undo steps in reverse order. Once it succeeds, the saga moves forward to the end.
- **Retriable steps** run after the pivot and must succeed. **Booking/Settlement** books the filled trade and updates ledgers. Because the trade is already live on the venue, teams retry transient errors with idempotent consumers ([SD07](/system-design/sd07-idempotency-end-to-end/)) and dead-letter replay ([SD08](/system-design/sd08-retries-dlq-and-replay/)).

Each service still writes its event or reply through the **transactional outbox** ([SD05](/system-design/sd05-transactional-outbox-and-relay/)). That way a crash right after a local commit never strands the workflow.

```mermaid
flowchart TD
  S1["1. Order Intake:<br/>Create Order (Pending)"] --> S2["2. Cash/Margin:<br/>Reserve Funds"]
  S2 --> S3["3. Exchange Routing:<br/>Place Trade (Pivot)"]
  S3 -->|"filled"| S4["4. Booking & Notify:<br/>Confirm Order (Retryable)"]
  S3 -->|"rejected"| C2["Compensate:<br/>Release Cash/Margin Hold"]
  C2 --> C1["Compensate:<br/>Mark Order Rejected"]
```

## Choreography vs orchestration

Two styles drive a saga from step to step: **choreography** and **orchestration**.

In **choreography**, no central service owns the flow. **Order Intake** commits and emits `OrderCreated`. **Cash/Margin Reservation** reads it, holds funds, and emits `CashReserved`. **Exchange Routing** reads `CashReserved`, sends the order, and emits `OrderRouted` or `OrderRejected`. On `OrderRejected`, **Cash/Margin Reservation** releases the hold. Choreography stays simple for two or three steps. Across 40+ teams, longer flows get hard to trace. Logic spreads across handlers, timeouts are hard to track, and new steps can create event loops.

In **orchestration**, one coordinator owns the state machine. It sends commands (`ReserveCash`, `RouteOrder`, `BookTrade`), waits for replies, sets step timeouts, and runs undo steps in reverse when a step fails:

```yaml
saga: PlaceSecuritiesOrder
steps:
  - name: createOrder        # compensatable
    do: OrderIntake.createPending
    compensate: OrderIntake.markRejected
  - name: reserveCash        # compensatable
    do: CashMargin.reserveFunds
    compensate: CashMargin.releaseFunds
  - name: routeToExchange    # pivot (go / no-go)
    do: ExchangeRouting.submitOrder
  - name: bookSettlement     # retriable (must succeed)
    do: Booking.recordTrade
```

Orchestration gives teams one place to see where an order is stuck, tune retries, or add a compliance step without rewiring every service. Flows that wait minutes or days—such as an exchange fill or manual check—often run on a **durable workflow engine** like Temporal or AWS Step Functions. The engine persists state, timers, and retries across crashes. Keep the coordinator thin: it directs steps while business rules stay inside each service.

## Guarding against missing isolation

Because each local step commits right away, a saga gives you atomicity and durability, but **no automatic isolation**—the "I" in ACID. Concurrent requests can see half-done work before the saga finishes.

Two bugs show up fast on **Securities Order Intake**:

- **Dirty reads:** another service sees a new order that later fails during routing.
- **Lost updates:** a parallel cash withdrawal spends funds while a hold is still in flight, or overwrites a saga update.

Three guards keep concurrent work safe:

- **Semantic locks:** tag in-flight rows with clear provisional states—`PENDING` on the order and `RESERVED` on the cash hold. Other requests check that state and refuse to spend held cash until the saga settles to `BOOKED` or `REJECTED`.
- **Idempotent compensations:** undo commands can arrive twice under at-least-once delivery ([SD07](/system-design/sd07-idempotency-end-to-end/)). Key every `releaseFunds` call by `orderId` so a repeat call flips `RESERVED -> RELEASED` once and never credits cash twice.
- **Out-of-order cancellation:** a timeout or user cancel can send `releaseFunds` before a slow `reserveFunds` arrives. Save a `CANCELLED` tombstone for that `orderId`. When the late `reserveFunds` shows up, it sees the tombstone and stops instead of leaving an orphan hold.

```stepwalk
sd10-saga-tombstone
```

That wraps up **Part A (Communication and events)**: we now have the full toolkit for service calls, reliable events, delivery guarantees, retries, schemas, and multi-step sagas. Next, **Part B (Data integration and reliability)** opens with **SD11: Change data capture (CDC), bulk migration, and backfill**, where we sync data across systems at scale.

## Recap

- **A saga** replaces two-phase commit with local commits and **compensating transactions** that undo earlier steps while keeping the audit trail.
- **Classify every step** as **compensatable** (undoable before the pivot), **pivot** (the go/no-go point), or **retriable** (retried until done after the pivot).
- **Use choreography** for short 2–3 step flows; pick **orchestration** (or a durable workflow engine) once flows grow, need timeouts, or cross many teams.
- **Sagas lack automatic isolation**, so concurrent requests can cause dirty reads or lost updates.
- **Protect in-flight rows** with **semantic locks** (`PENDING` / `RESERVED`), **idempotent compensations** keyed by `orderId`, and **tombstones** for out-of-order cancels.

## Sources

- [Garcia-Molina & Salem (1987) — Sagas (Cornell reading copy)](https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf)
- [microservices.io (Chris Richardson) — Pattern: Saga](https://microservices.io/patterns/data/saga.html)
- [Microsoft Learn (Azure Architecture Center) — Saga distributed transactions pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/saga)
- [AWS Prescriptive Guidance — Saga patterns](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga-patterns.html)
- [Temporal Documentation — Saga Pattern](https://docs.temporal.io/design-patterns/saga-pattern)
