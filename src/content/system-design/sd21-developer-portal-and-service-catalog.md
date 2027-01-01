---
title: 'Developer Portal and Service Catalog: Backstage, Scaffolding, and Unique Names'
description: 'How a catalog-first developer portal gives every service one owner and one unique name, how Backstage models that data, and what scaffolding templates can and cannot keep consistent across teams.'
summary: 'Treat the service catalog as the source of truth for ownership and names, keep its data in each repository, make registration a condition for production, and use scaffolding templates for a good first day rather than for ongoing consistency.'
pubDate: '2027-01-01T15:00:00+01:00'
section: system-design
topic: sd21
draft: true
---

**A service catalog** is the record of which services exist, who owns them, and what they depend on. A **developer portal** is the front door to that record: one place to find a service, read its docs, or create a new one. The portal gets the attention, but the catalog carries the value. A polished portal on top of wrong ownership data only helps people reach the wrong team faster.

## The question nobody can answer at 09:05

On our **Securities Order Intake** platform, 40+ teams run services around one order flow. In [SD11](/system-design/sd11-cdc-bulk-migration-and-backfill/), the firm acquired a smaller brokerage, and its systems came along. Now picture an alert just after the market opens: `order-service` is failing.

Two services have that name. One belongs to the original platform and one came with the acquisition. Dashboards mix their telemetry, the wiki page names a team that no longer exists, and the on-call engineer starts asking in chat. The code may be a five-minute fix. Finding its owner takes longer.

**Paved roads** (SD20) tell teams how to build. A catalog tells everyone what was built and who answers for it.

## Catalog-first: register before you run

A catalog filled in after the fact goes stale, because nothing breaks when it is wrong. **Catalog-first** reverses the order: a service needs a valid entry before it can reach production, and other systems read from that entry.

[Backstage](https://backstage.io/docs/overview/what-is-backstage) is an open source framework for building such portals. Its catalog reads YAML files kept in source control, usually next to the code:

```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: order-intake
  description: Accepts and validates securities orders
spec:
  type: service
  lifecycle: production
  owner: group:order-intake-team
  system: order-capture
  providesApis: [order-intake-api]
  consumesApis: [risk-api]
```

Ownership changes now go through a pull request, like any other change. Three habits keep the data honest:

- **Own by team, not by person.** People move; a group with an on-call rota stays.
- **Validate in CI.** Reject an unknown owner, a missing lifecycle, or a name already in use.
- **Give the data a consumer.** Route alerts, access reviews, or deploy approvals from the catalog. Someone notices a wrong owner when the page goes to the wrong team.

Declared dependencies still drift. `consumesApis` says what a team intended; traces (SD15) show what really happened. Compare the two instead of trusting either alone.

## One unique name, everywhere

The name is the join key between systems that never talk to each other: catalog, deployment, traces, dashboards, and cost reports. If they disagree, every incident starts with translation.

Do not assume the tool solves this for you. Backstage requires names to be unique **per kind, within a namespace**, ignoring case. Two teams can therefore both register `order-service` in different namespaces. OpenTelemetry has a similar rule: `service.name` should be unique within its `service.namespace`. Both are valid models, but a dashboard that groups only by `service.name` will still merge the two services.

For most platforms, one flat, global name is simpler. Pick a format that every system accepts. Backstage allows uppercase letters, underscores, and dots, while Kubernetes label names allow only lowercase letters, digits, and hyphens, up to 63 characters. The strictest rule wins:

```text
^[a-z]([-a-z0-9]{0,61}[a-z0-9])?$
```

Name services after what they do (`order-intake`), not after the team or project. Teams get reorganized more often than domains do. Treat a rename as a migration, too: changing `service.name` splits history and can silence alerts, so run old and new side by side as in SD16.

## Scaffolding fixes day one, not day 200

**Scaffolding templates** create a new service from a form. Backstage Software Templates load a code skeleton, fill in variables, publish it to a host such as GitHub or GitLab, and register the result in the catalog.

```mermaid
flowchart TD
  Dev["Team fills in template form"] --> Check{"Name free and<br/>owner valid?"}
  Check -->|"no"| Dev
  Check -->|"yes"| Repo["Create repository<br/>with catalog entry"]
  Repo --> Cat["Register in catalog"]
  Cat --> Gate["Deploy gate<br/>reads catalog"]
  Gate --> Prod["Production"]
  Cat --> Use["Alerts, dashboards,<br/>access reviews"]
```

A good template makes the right choice the easy one: timeouts from [SD13](/system-design/sd13-resilience-patterns/), tracing, health checks, and a pipeline are there on the first commit.

The trap is that generated code is a **copy**. When the template improves, services created last year do not. So keep templates thin. Put only what a team should own and edit in the skeleton, and put shared behavior in versioned libraries and pipelines that can be upgraded later.

## What the portal costs

Backstage is a framework, not a finished product. Someone has to host it, upgrade it, maintain its plugins, and fix broken integrations. That is a standing commitment, so grow into it:

1. **Start with the file.** Agree on the entry format and the naming rule, then check both in CI. This works before any portal exists.
2. **Add search and ownership.** Host the catalog once enough entries are correct to be useful.
3. **Add templates** for the one or two service types teams create most.
4. **Add plugins** only when a team asks for one and will use it.

Be careful with the gate as well. For existing services, start with warnings, publish the gaps, and enforce on new services first. Keep a **break-glass path** so an urgent fix is never blocked because the catalog is down.

With every service named and owned, we can finally ask which ones still run an old version of shared code. **SD22** covers shared libraries and BOMs.

## Recap

- **The catalog is the product; the portal is its interface.** Get ownership data right first.
- **Go catalog-first:** keep entries in source control, validate them in CI, and make other systems depend on them.
- **Use one unique service name** across catalog, deployment, and telemetry, in the strictest format any of them needs.
- **Use templates for day one** and versioned libraries for everything that must change later.
- **Count the running cost** of a portal, and start with the smallest version that answers "who owns this?"

## Sources

- [Backstage — What is Backstage?](https://backstage.io/docs/overview/what-is-backstage)
- [Backstage — Software Catalog](https://backstage.io/docs/features/software-catalog/)
- [Backstage — Descriptor Format of Catalog Entities](https://backstage.io/docs/features/software-catalog/descriptor-format)
- [Backstage — Software Templates](https://backstage.io/docs/features/software-templates/)
- [OpenTelemetry — Service semantic conventions](https://opentelemetry.io/docs/specs/semconv/resource/service/)
- [Kubernetes — Object Names and IDs](https://kubernetes.io/docs/concepts/overview/working-with-objects/names/)
