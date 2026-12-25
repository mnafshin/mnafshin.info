---
title: 'Probes and Graceful Shutdown'
description: How Kubernetes uses startup, readiness, and liveness probes to manage container health, what belongs in each check, and how to shut down backend Pods without dropping requests.
summary: "Kubernetes uses three kubelet probes—startup, readiness, and liveness—to manage container health beyond whether a process is alive. Keep external dependencies out of liveness probes to avoid restart storms, and be selective with readiness so an async or optional dependency like Kafka being degraded does not take your entire API offline. For zero-downtime rolling updates, pair a short preStop sleep with application graceful shutdown (such as Spring Boot's server.shutdown=graceful) and a matching terminationGracePeriodSeconds so EndpointSlice updates propagate before SIGTERM closes the server."
pubDate: '2026-12-23T19:00:00Z'
section: k8s
topic: lifecycle
tags: [probes, liveness, readiness, startup, graceful-shutdown, spring-boot, kubernetes]
draft: false
---

**Probes** and **graceful shutdown** are how Kubernetes and your backend application coordinate the start, steady operation, and shutdown of every container. In [Pods](/k8s/pods/) and [Deployments](/k8s/deployments-replicasets-rolling-updates-and-rollback/), we saw that Kubernetes replaces failing containers and rolls out new versions automatically—but only if it knows more than "process 1 is still running." A JVM process can be alive while warming up, frozen in a deadlock, or exiting mid-request. Probes tell the kubelet whether your app has booted, can accept traffic, or needs a restart, while graceful shutdown lets an outgoing Pod finish in-flight work before disappearing.

## The three probes: startup, readiness, and liveness

The kubelet runs up to three health checks against each container—usually lightweight HTTP GET requests (`httpGet`), though `tcpSocket`, `grpc`, and `exec` commands are also supported. Each probe answers a different question:

- **Startup probe:** *"Has this container finished booting?"* While a startup probe runs, Kubernetes pauses both liveness and readiness checks. Once it succeeds once, it never runs again. For slower-starting JVM and Spring Boot services, sizing `failureThreshold × periodSeconds` to cover worst-case boot time is far cleaner than guessing a large `initialDelaySeconds`. If boot still times out, kubelet restarts the container.
- **Readiness probe:** *"Can this Pod serve traffic right now?"* Readiness controls whether the Pod's IP is marked ready in its Service's EndpointSlice (from [Services and DNS](/k8s/services-and-dns/)). When readiness fails, Kubernetes **removes the Pod from Service traffic without restarting it**, and adds it back once it recovers.
- **Liveness probe:** *"Is this process still making progress?"* Liveness catches deadlocks or wedged threads where the process is alive but unresponsive. When liveness fails, kubelet **restarts the container**.

## What belongs in liveness vs. readiness

The most common production mistake with probes is pointing both liveness and readiness at one deep health check that pings every downstream system.

**Never put external dependencies in a liveness probe.** Imagine Postgres has a five-second network blip. If `order-service` checks the database in its liveness probe, kubelet sees every replica fail and restarts all of them at once. Restarting your app cannot fix Postgres—it only triggers a restart storm and slow JVM cold starts right when the database recovers. Liveness should check only whether the process itself is alive.

**Be selective with readiness too.** Readiness should reflect whether a Pod can usefully serve incoming requests:

- **Critical synchronous dependency down (Postgres):** If `order-service` cannot read or create orders without its primary database, failing readiness can make sense—knowing that if Postgres is down for *every* replica, all Pods become unready and callers fail fast instead of waiting for a timeout.
- **Degraded asynchronous or optional dependency (Kafka):** Suppose `order-service` publishes events to Kafka asynchronously—buffering them in a [transactional outbox](/system-design/sd05-transactional-outbox-and-relay/) or retrying in the background—while HTTP order requests still succeed. **Keep readiness UP.** Failing readiness when Kafka is degraded takes a working synchronous API offline unnecessarily.

Spring Boot Actuator supports this split out of the box with `management.endpoint.health.probes.enabled=true`: `/actuator/health/liveness` checks only `livenessState` (never external systems), while `/actuator/health/readiness` checks `readinessState` plus only the critical dependencies you explicitly include.

```mermaid
flowchart TD
  DB["Brief Postgres blip (5s)"] --> LP["Liveness probe checks DB<br/>fails on every replica"]
  LP --> STORM["kubelet restarts all order-service Pods<br/>(restart storm + slow JVM cold starts)"]
  LP -.-> FIX["Fix: keep liveness process-only;<br/>put critical DB checks in readiness,<br/>keep readiness UP if Kafka degrades"]
  classDef fix fill:#dcfce7,stroke:#166534,stroke-width:2px,color:#14532d
  class FIX fix
```

## Configuring probes and shutdown for `order-service`

Here is a clean container configuration inside the `order-service` Deployment combining all three probes with graceful shutdown:

```yaml
spec:
  terminationGracePeriodSeconds: 35
  containers:
    - name: order-service
      image: ghcr.io/shop/order-service:1.4.0
      ports:
        - name: http
          containerPort: 8080
      startupProbe:
        httpGet:
          path: /actuator/health/liveness
          port: http
        periodSeconds: 5
        failureThreshold: 30
      readinessProbe:
        httpGet:
          path: /actuator/health/readiness
          port: http
        periodSeconds: 5
        timeoutSeconds: 2
        failureThreshold: 3
      livenessProbe:
        httpGet:
          path: /actuator/health/liveness
          port: http
        periodSeconds: 10
        timeoutSeconds: 2
        failureThreshold: 3
      lifecycle:
        preStop:
          sleep:
            seconds: 5
```

The startup probe gives `order-service` up to 150 seconds (`30 × 5s`) to boot, yet hands off to readiness and liveness as soon as the app responds—even after 8 seconds. Using the native `preStop.sleep` handler also works in distroless images that have no shell.

## Graceful shutdown: avoiding the termination race

During a rolling update or scale-down, a Pod enters `Terminating`. At that moment, Kubernetes does two things **in parallel**:

1. The control plane marks the Pod's endpoint as terminating (not ready) in EndpointSlices, and kube-proxy, Ingress, or Gateway controllers asynchronously update their routing rules.
2. On the node, kubelet runs any `preStop` hook, sends `SIGTERM` to process 1, and counts down `terminationGracePeriodSeconds` (default 30 seconds) before sending `SIGKILL`.

Because these paths run concurrently, `SIGTERM` often reaches your container *before* every node's proxy stops routing requests to it. If your app closes its HTTP socket immediately on `SIGTERM`, callers hit connection-refused errors or `502 Bad Gateway` during deployments.

Fixing this race takes three coordinated settings:

1. **Wait briefly in `preStop`:** A 5-to-10-second `preStop` sleep delays `SIGTERM` while `order-service` keeps serving straggler requests routed before proxy rules finished propagating.
2. **Drain in-flight requests in the app:** In Spring Boot, set `server.shutdown=graceful` and `spring.lifecycle.timeout-per-shutdown-phase=20s`. Once `SIGTERM` arrives, the server stops accepting new connections and lets active requests finish.
3. **Size `terminationGracePeriodSeconds` for both:** The grace period starts when `preStop` begins—not when `SIGTERM` arrives. Set it higher than `preStop` plus your drain timeout (`5s + 20s` with a 10-second buffer → `35s`) so kubelet never cuts off a clean drain with `SIGKILL`.

Step through the termination race without `preStop`, then run **With fix** to see `preStop` + Spring Boot graceful shutdown drain traffic cleanly:

```stepwalk
k8s-graceful-shutdown
```

## Recap

- **Startup probes** pause liveness and readiness while slow-starting apps boot, preventing kubelet from killing a JVM mid-startup.
- **Readiness probes** remove a Pod's IP from Service EndpointSlices without restarting it; **liveness probes** restart a container when the process itself is wedged.
- **Never check external dependencies in liveness probes**, and be selective with readiness—keep `order-service` ready when async Kafka is degraded, while deciding carefully about critical synchronous dependencies like Postgres.
- Because EndpointSlice updates and `SIGTERM` run **in parallel**, a short `preStop` sleep prevents dropped requests while routing rules catch up.
- Pair `preStop` with `server.shutdown=graceful` and a `terminationGracePeriodSeconds` larger than both combined.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Liveness, Readiness, and Startup Probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/)
- [Kubernetes documentation: Configure Liveness, Readiness and Startup Probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [Kubernetes documentation: Termination of Pods](https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/)
- [Kubernetes documentation: Explore Termination Behavior for Pods And Their Endpoints](https://kubernetes.io/docs/tutorials/services/pods-and-endpoint-termination-flow/)
- [Spring Boot reference: Actuator Endpoints (Kubernetes Probes)](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html#actuator.endpoints.kubernetes-probes)
- [Spring Boot reference: Graceful Shutdown](https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html)
- [KodeKloud: Liveness vs Readiness vs Startup Probes in Kubernetes](https://kodekloud.com/blog/liveness-vs-readiness-vs-startup-probes/)
- [Spacelift: Kubernetes Health Checks: Types, Configuration & Debugging](https://spacelift.io/blog/kubernetes-health-check)
- [Google Cloud Blog: Kubernetes best practices: Setting up health checks with readiness and liveness probes](https://cloud.google.com/blog/products/containers-kubernetes/kubernetes-best-practices-setting-up-health-checks-with-readiness-and-liveness-probes)
