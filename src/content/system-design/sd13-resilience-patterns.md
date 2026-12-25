---
title: 'Resilience Patterns: Timeouts, Retries, Circuit Breakers, Bulkheads, and Rate Limits'
description: 'How timeouts, bounded retries with jitter, circuit breakers, bulkheads, and rate limits work together as one defense-in-depth stack to stop slow dependencies from cascading across services.'
summary: 'Combine timeouts and deadline propagation, bounded retries with jitter and retry budgets, circuit breakers, bulkheads, and rate limits with load shedding as one layered stack so a slow dependency degrades one path instead of crashing the whole platform.'
pubDate: '2026-12-23T21:00:00+01:00'
section: system-design
topic: sd13
draft: false
---

**Synchronous call resilience** is the set of guardrails that stops one slow or broken service from taking down the rest of a platform. Over a network, a call rarely fails fast on its own. More often, it hangs until threads, sockets, and memory run dry. Five controls work together to stop that chain reaction: timeouts, bounded retries, circuit breakers, bulkheads, and rate limits with load shedding.

## Timeouts and deadline propagation

In our **Securities Order Intake** platform, placing an order calls the **Risk** service on the hot path, while portfolio views call the **Quote** service. Suppose Risk slows down and Order Intake keeps a 60-second default timeout. Every new order pins a worker thread for a full minute. Within seconds, no threads are left and the whole service stalls.

Every outbound call needs a clear **connect timeout** and **read timeout**. Size them from real latency data—just above p99 latency, never a guess. Even better, set one **deadline** at the edge and pass the time left on each hop (**deadline propagation**, built into gRPC as shown in [SD02](/system-design/sd02-rest-vs-grpc-part1/)). If a trader's call has a 500 ms budget and Risk takes 350 ms, the next hop gets only 150 ms. When time runs out, downstream work stops right away instead of computing an answer the caller already dropped.

## Bounded retries, jitter, and retry budgets

A timeout ends a hung call, and a **retry** can mask a brief blip. Without strict bounds, though, retries turn a dip into a **retry storm**. If three layers each retry three times, one failed request becomes up to 27 calls slamming an overloaded Risk service.

Three rules keep synchronous retries safe (async consumer retries and dead-letter queues live in [SD08](/system-design/sd08-retries-dlq-and-replay/)):

- **Retry only safe or idempotent calls:** reads are safe, and writes must send an `Idempotency-Key` (see [SD07](/system-design/sd07-idempotency-end-to-end/)) so a second try never books a trade twice.
- **Cap tries and add backoff with jitter:** allow only one or two retries at one layer—usually near the edge. Add random jitter to the wait time so stalled callers do not wake up at the same instant.
- **Set a retry budget:** keep retries under a small share of traffic—Google SRE uses a 10% cap per client. Once that budget runs out, stop retrying and fail fast.

```stepwalk
sd13-retry-storm
```

## Circuit breakers: fail fast when a peer is down

When Risk fails half its calls, retrying every order wastes threads and keeps Risk from healing. A **circuit breaker** watches recent call results and cuts off traffic to a sick peer on its own.

It moves through three states:

- **Closed:** traffic flows as usual while the breaker tracks error rates and slow calls in a sliding window.
- **Open:** once errors pass a threshold (such as 50% over 20 calls), the breaker trips. New calls fail fast in under a millisecond without touching Risk, returning a clear error or a safe fallback.
- **Half-Open:** after a cool-down pause, the breaker sends a few test calls. If they pass, it closes; if they fail, it opens again.

```stepwalk
sd13-circuit-breaker
```

## Bulkheads: keep failure inside one pool

Even with timeouts and breakers, a burst of slow Risk calls can still fill every thread or socket in Order Intake. Because Quote lookups share the same process, healthy portfolio views freeze right next to order entry.

A **bulkhead**—named after watertight walls in a ship hull—splits concurrency into separate pools or semaphores per peer. Give Risk at most 40 active slots and Quote its own 60 slots. Now a Risk slowdown fills only those 40 slots. Extra Risk calls fail fast, while traders still view live quotes without delay.

## Rate limits and load shedding: protect the server

The first four tools shield callers from sick peers. A service must also shield itself from heavy load:

- **Rate limiting** enforces fair use per tenant or client (such as 100 orders per second per desk) with token-bucket or sliding-window limits. Extra calls get HTTP `429 Too Many Requests` and a `Retry-After` header.
- **Load shedding** guards server health when CPU, queues, or memory near full load—even if each tenant stays within its quota. The server drops low-priority work first (shedding quote refreshes to keep order placement alive) and returns `503 Service Unavailable`.

## Putting the five layers in order

None of these five tools is enough on its own. Place them in one clear order from service entry to the outbound wire:

```mermaid
flowchart TD
  In["Incoming request"] --> L1["1. Rate limit & load shedding<br/>(drop excess or low-priority load at entry)"]
  L1 --> L2["2. Bulkhead<br/>(isolate Risk pool from Quote pool)"]
  L2 --> L3["3. Timeout & deadline<br/>(cap wait time; pass remaining ms downstream)"]
  L3 --> L4["4. Circuit breaker<br/>(fail fast when Risk error rate trips)"]
  L4 --> L5["5. Bounded retry + jitter<br/>(retry transient idempotent calls within budget)"]
  L5 --> Out["Outbound call to Risk"]
```

Keep the policy in one layer instead of stacking retries in both app code and a service mesh. Spring and Resilience4j wiring live on the SpringUniverse channel, and Envoy or mesh rules live on the Kubernetes channel.

Even with all five layers tuned, running heavy reads and order writes on one store still causes contention. In **SD14**, we split read traffic from writes with **read models and CQRS**.

## Recap

- **Set clear timeouts and pass deadlines** so no downstream service burns CPU on a call the caller already dropped.
- **Bound retries with jitter and a retry budget**—only on safe or idempotent calls—so a brief blip never grows into a retry storm.
- **Use a circuit breaker** to fail fast when a peer is unhealthy and give it space to heal.
- **Add bulkheads** to isolate thread or socket pools per peer so a slow Risk service never starves Quote views.
- **Pair rate limits with load shedding** at service entry for per-tenant fairness (`429`) and server survival by dropping low-priority work first (`503`).

## Sources

- [AWS Builders' Library — Timeouts, retries, and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- [AWS Builders' Library — Using load shedding to avoid overload](https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/)
- [Google SRE Book — Handling Overload](https://sre.google/sre-book/handling-overload/)
- [Martin Fowler — Circuit Breaker](https://martinfowler.com/bliki/CircuitBreaker.html)
- [Microsoft Learn — Bulkhead pattern (Azure Architecture Center)](https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead)
- [Microsoft Learn — Throttling pattern (Azure Architecture Center)](https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling)
