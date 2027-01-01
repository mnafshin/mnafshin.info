---
title: 'Production-ready Spring Boot: Actuator, Health, Metrics, and Tracing'
description: 'How Spring Boot Actuator exposes health, metrics, and tracing; which endpoints are safe to open; and how the OpenTelemetry starter connects a Boot 4 service to a collector.'
summary: 'Actuator adds production endpoints such as health and metrics. Only health is exposed over the web by default. Keep sensitive endpoints closed, use readiness and liveness for Kubernetes, and add the OpenTelemetry starter when you need traces exported to a collector.'
pubDate: '2027-01-01T16:00:00Z'
section: spring
topic: observability
relatedVideos: []
relatedShorts: []
draft: false
---

**Spring Boot Actuator** adds production-ready endpoints to an application: health, metrics, and information about the running process. It does not replace your API. It tells you whether the process is up, how it is behaving, and, with tracing, where a request spent its time.

The coffee-shop service from the earlier articles already handles orders. Once it runs outside a laptop, you need those signals without opening every internal detail to the network.

## Add Actuator and see what is exposed

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
```

By default, only the `health` endpoint is exposed over HTTP, under `/actuator/health`. Other endpoints can exist and still stay closed on the web. That default is deliberate: `env`, `beans`, and heap dumps can leak configuration and data.

Expose only what an operator needs:

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health, metrics, prometheus
  endpoint:
    health:
      show-details: when-authorized
```

Do not set `management.endpoints.web.exposure.include=*` on a public port. If you need the wider set, put Actuator on a separate management port and keep that port off the public network. Secure it with Spring Security the same way you secure any other internal endpoint.

## Health, readiness, and liveness

`/actuator/health` reports an aggregate status. Details can include the database and disk, depending on `show-details`. `when-authorized` shows details only to an authorized caller. `never` hides them from everyone.

On Kubernetes, Boot can expose liveness and readiness groups. Readiness should fail when the service cannot serve traffic, for example when its database is required and down. Liveness should fail only when the process is stuck and a restart is the right response. [Probes and graceful shutdown](/k8s/probes-and-graceful-shutdown/) explains why a dependency outage belongs in readiness, not in liveness.

```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true
```

## Metrics with Micrometer

Actuator uses **Micrometer** as the metrics facade. HTTP server requests, JVM memory, and connection pools can emit meters without each library talking to a monitoring product directly. A registry exports those meters. The Prometheus registry is a common choice when the cluster already scrapes Prometheus.

```xml
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-registry-prometheus</artifactId>
</dependency>
```

Then expose the `prometheus` endpoint and scrape it from the monitoring network. Name meters carefully. A tag with unbounded values, such as a raw user id, creates too many time series.

## Tracing with the OpenTelemetry starter

Metrics say that checkout is slow. A **trace** shows which call inside one request was slow. Spring Boot's OpenTelemetry support can export traces with `spring-boot-starter-opentelemetry`.

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-opentelemetry</artifactId>
</dependency>
```

Sampling decides how many traces you keep. `management.tracing.sampling.probability` sets the fraction. Start lower than `1.0` in production so tracing does not dominate CPU and storage. Point the exporter at your collector, and keep trace ids out of places they do not belong. The design of trace and correlation ids across services is covered in the System Design path.

```mermaid
flowchart TD
  App["Coffee shop API"] --> Health["/actuator/health"]
  App --> Meters["Micrometer meters"]
  App --> Trace["Trace export"]
  Health --> K8s["Kubernetes probes"]
  Meters --> Prom["Prometheus scrape"]
  Trace --> Col["OpenTelemetry collector"]
```

## Recap

- **Actuator** adds health, metrics, and related production endpoints.
- Only **health** is exposed on the web by default. Do not expose every endpoint on a public port.
- Use **readiness** for "can this instance take traffic" and **liveness** for "should this instance be restarted".
- **Micrometer** records metrics; a registry such as Prometheus exports them.
- **`spring-boot-starter-opentelemetry`** exports traces. Sample in production, and send them to a collector.

## Sources

- Spring Boot Reference: [Actuator endpoints](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html)
- Spring Boot Reference: [Metrics](https://docs.spring.io/spring-boot/reference/actuator/metrics.html)
- Spring Boot Reference: [Tracing](https://docs.spring.io/spring-boot/reference/actuator/tracing.html)
- Micrometer Documentation: [Concepts](https://docs.micrometer.io/micrometer/reference/concepts.html)
