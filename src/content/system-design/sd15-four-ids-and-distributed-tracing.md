---
title: 'The Four IDs: Tenant, Trace, Correlation, and Request'
description: 'Why a multi-service request needs four different identifiers, what each one is allowed to mean, and how W3C trace context carries a trace across service boundaries.'
summary: 'A tenant id says whose data this is. A trace id follows one distributed operation. A correlation id ties related work that may span several traces. A request id identifies one hop. Propagate them on purpose, and do not put secrets or personal data in them.'
pubDate: '2027-01-01T14:05:00+01:00'
section: system-design
topic: sd15
draft: false
---

When a trader's order disappears between **Order Intake**, **Risk**, and the search index from [SD14](/system-design/sd14-read-models-and-cqrs/), the logs in three services do not line up by themselves. Four identifiers answer four different questions. Mixing them into one "request id" is how an incident turns into a guess.

## Four questions, four IDs

| ID | Question it answers | Where it comes from |
| --- | --- | --- |
| Tenant id | Whose data is this? | The authenticated session, never a free client field |
| Trace id | Which distributed operation is this? | Created at the edge, or continued from an incoming trace |
| Correlation id | Which business conversation is this? | Created when the business flow starts, and copied onto later work |
| Request id | Which single HTTP or RPC call is this? | Created by the service that receives that call |

The **tenant id** is an authorization boundary. It belongs in logs so an operator can filter one tenant, and it belongs in data access so a query cannot cross tenants. It is not a substitute for a trace id. Two tenants can have unrelated requests in flight at the same time.

The **trace id** identifies one distributed trace: the tree of work caused by one incoming operation. A span is one step inside that trace. The W3C `traceparent` header carries the trace id and the parent span id to the next service.

The **correlation id** ties together work that may not share one trace. A trader places an order, the outbox relay publishes `OrderAccepted` minutes later, and a projector updates search. Those steps can be separate traces. The correlation id, often the order id or a conversation id, lets support follow the business flow across them.

The **request id** identifies one hop. Order Intake can log its own request id even when it also records the trace id. The next service creates its own request id. Do not expect the request id to survive unchanged across the platform.

## Propagate trace context, and start a new request id

At the edge, if the caller did not send a valid trace context, create a trace id. Pass `traceparent` on every outbound call. Each service creates a child span and its own request id.

```mermaid
sequenceDiagram
  participant T as Trader
  participant O as Order Intake
  participant R as Risk
  T->>O: place order
  Note over O: new request id<br/>trace id T1
  O->>R: check risk, traceparent T1
  Note over R: new request id<br/>same trace id T1
  R-->>O: approved
  O-->>T: order accepted
```

Put the four ids in structured logs. A search for the trace id should find every hop of that operation. A search for the correlation id should find the later async steps as well.

Do not put names, emails, tokens, or account numbers into any of these ids. The W3C Trace Context specification warns that trace context can cross trust boundaries. Treat the ids as opaque.

## Sampling and async boundaries

Tracing every request can be expensive. Head sampling decides at the start whether a trace is recorded. If Order Intake samples a trace out, Risk should follow that decision when it receives the context, so a trace is not half recorded.

Async work needs an explicit handoff. When the relay publishes an event, include the correlation id and, if you want the async step in the same trace, the trace context. A consumer that starts with no context creates a new trace. That is acceptable if the correlation id still links the logs. What fails an investigation is a consumer that logs neither.

## Recap

- **Tenant id** scopes data and logs to one customer of the platform.
- **Trace id** follows one distributed operation across services.
- **Correlation id** follows a business flow that may span several traces.
- **Request id** identifies one hop and is created again at each service.
- Propagate W3C trace context, keep personal data out of ids, and pass correlation across async boundaries.

## Sources

- W3C: [Trace Context](https://www.w3.org/TR/trace-context/)
- OpenTelemetry: [Traces](https://opentelemetry.io/docs/concepts/signals/traces/)
- OpenTelemetry: [Context propagation](https://opentelemetry.io/docs/concepts/context-propagation/)
- Google: [Dapper, a Large-Scale Distributed Systems Tracing Infrastructure](https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/)
