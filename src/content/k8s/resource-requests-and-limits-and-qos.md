---
title: 'Resource Requests and Limits, QoS'
description: How Kubernetes uses CPU and memory requests to schedule Pods and limits to cap them at runtime, why CPU throttling and memory OOMKilled behave so differently, and how QoS classes decide which Pods are evicted first.
summary: "Requests are the minimum CPU and memory a container is guaranteed: the scheduler uses them to pick a node, and a Pod that fits nowhere stays Pending. Limits are the runtime ceiling enforced by Linux cgroups: crossing a CPU limit only throttles the container, while crossing a memory limit gets it killed with OOMKilled and exit code 137. From these values Kubernetes infers a QoS class for each Pod—Guaranteed, Burstable, or BestEffort—which guides eviction order when a node runs low on memory. For Spring Boot services, leave headroom between the JVM heap and the container memory limit, for example with -XX:MaxRAMPercentage."
pubDate: '2026-12-23T21:00:00Z'
section: k8s
topic: resources
tags: [resources, requests, limits, qos, cpu-throttling, oomkilled, jvm, kubernetes]
draft: false
---

**Resource requests and limits** tell Kubernetes how much CPU and memory a container needs, and how much it may use. Requests decide where a Pod runs; limits cap it at runtime. From the same values, Kubernetes also gives every Pod a **Quality of Service (QoS) class**, which matters when a node runs short of memory.

We continue with the Spring Boot `order-service`. Its resources live in the container's `resources` block:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: order-service
  template:
    metadata:
      labels:
        app: order-service
    spec:
      containers:
        - name: order-service
          image: registry.example.com/shop/order-service:1.4.0
          resources:
            requests:
              cpu: "250m"
              memory: "512Mi"
            limits:
              memory: "512Mi"
```

Here `order-service` asks for a quarter of a CPU and 512 MiB of memory, and may never exceed 512 MiB of memory. There is deliberately no CPU limit.

## Requests: what the scheduler reserves for your Pod

A **request** is the minimum of a resource that Kubernetes guarantees to a container. The scheduler (see [Cluster Architecture](/k8s/cluster-architecture-control-plane-and-nodes/)) adds up the requests of the Pods already on each node and checks whether the new Pod still fits, without looking at current usage. If no node has enough unreserved CPU or memory, the Pod stays `Pending`.

A request is a reservation, not a cap: with spare capacity and no limit, a container may use more than it requested.

## Limits: the ceiling enforced at runtime

A **limit** is the maximum a container may use. At runtime, the kubelet passes them to the Linux kernel, which enforces them with **cgroups**.

### Units: millicores, Mi and M

CPU is measured in cores; fractions are usually written in **millicores**: `250m` is 0.25 of a core, and `1000m` equals `1`.

Memory is in bytes. Decimal suffixes such as `M` and `G` are powers of 1000, while binary suffixes such as `Mi` and `Gi` are powers of 1024, so `512Mi` is slightly more than `512M`. Never write a lowercase `m` for memory: `400m` means 0.4 **bytes**.

## CPU is compressible, memory is not

CPU is a **compressible** resource: a process that gets less CPU simply runs more slowly. Memory is **incompressible**: once given to a process, it cannot be taken back without stopping that process. So the two limits fail in very different ways.

**Exceeding a CPU limit causes throttling.** The kernel gives the container a fixed budget of CPU time for each short period (usually 100 milliseconds) and pauses it until the next period once the budget is used up, even if the node is idle. For `order-service`, that can mean latency spikes, slow Spring Boot startup, and probes timing out even though the app is healthy (see [Probes and Graceful Shutdown](/k8s/probes-and-graceful-shutdown/)). Throttling is easy to miss: average CPU usage can look well below the limit while short bursts keep hitting it.

Because of this, many teams set realistic CPU **requests** but generous CPU limits or none at all; the request still protects the container on a busy node, because the kernel shares CPU in proportion to requests. Others keep CPU limits for predictability. Either way, always set memory requests and limits.

**Exceeding a memory limit causes a kill.** When a container goes beyond its memory limit and the kernel cannot free enough memory, the kernel terminates it. Kubernetes reports this as **`OOMKilled`** with exit code `137`. `kubectl describe pod` shows it, as explained in [Debugging Apps in the Cluster](/k8s/debugging-apps-in-the-cluster/).

## The JVM needs headroom below the memory limit

Modern JVMs are **container-aware**: they read the container's memory limit, not the node's total memory. By default the maximum heap is only about a quarter of it, so many Spring Boot images raise it:

```bash
java -XX:MaxRAMPercentage=75.0 -jar order-service.jar
```

The JVM also needs memory outside the heap for metaspace (loaded classes), thread stacks, compiled code, and other native allocations, and all of it counts toward the container limit. If heap plus this extra memory exceeds the limit, the kernel kills the container even though the heap never ran out. So never size the heap to 100% of the limit; leave headroom. Because memory limits are enforced **reactively**, `order-service` can start fine and be killed later in a traffic peak.



```mermaid
flowchart TD
  LIM["Container limits"]
  LIM --> CPU["CPU limit (compressible)<br/>CFS throttling -> higher latency"]
  LIM --> MEM["Memory limit (incompressible)<br/>Heap + metaspace + stacks + native<br/>exceeds limit -> OOMKilled (exit 137)"]
  MEM -.-> FIX["Fix: set -XX:MaxRAMPercentage=75.0<br/>leaving off-heap headroom below memory limit"]
  classDef fix fill:#dcfce7,stroke:#166534,stroke-width:2px,color:#14532d
  class FIX fix
```

## QoS classes: who is evicted first

Kubernetes assigns each Pod a **QoS class** automatically. There is no `qosClass` field; the class is inferred from the containers' CPU and memory requests and limits:

1. **`Guaranteed`**: every container has CPU and memory requests **and** limits, and each request equals its limit. These Pods are the last to be evicted.
2. **`Burstable`**: at least one container has a CPU or memory request or limit, but the Pod does not meet the `Guaranteed` rules. These Pods are evicted after `BestEffort` Pods.
3. **`BestEffort`**: no container has any CPU or memory request or limit. These Pods are the first to be evicted.

Our `order-service` is `Burstable`: its memory request equals its limit, but its CPU has a request and no limit. This suits most stateless APIs, because memory stays predictable without capping CPU.

The QoS class matters when the **node** runs low on memory, which is different from a container hitting its own limit. To keep the node stable, the kubelet **evicts** Pods, guided by QoS class: `BestEffort` first, then `Burstable`, then `Guaranteed`. Within a class, Pods using more than they requested are the main candidates. So a `BestEffort` `order-service` could be stopped because a neighbor used too much memory. To check the assigned class:

```bash
kubectl get pod order-service-6c8f9b7d4-x2k9p -o jsonpath='{.status.qosClass}'
```

```mermaid
flowchart TD
  PRESS["Node memory pressure"] --> BE["1. BestEffort evicted first<br/>(no requests or limits)"]
  BE --> BU["2. Burstable evicted next<br/>(requests < limits or partial)"]
  BU --> GU["3. Guaranteed evicted last<br/>(requests = limits for CPU & memory)"]
```

## Recap

- **Requests** are the guaranteed minimum, used by the scheduler to place a Pod; if no node fits, the Pod stays `Pending`.
- **Limits** are the runtime ceiling, enforced by Linux cgroups on the node.
- CPU uses cores and **millicores** (`250m` = 0.25 core); memory uses binary `Mi`/`Gi` or decimal `M`/`G`, and a lowercase `m` on memory means millibytes.
- **CPU is compressible**: hitting a CPU limit **throttles** the container and raises latency. **Memory is incompressible**: exceeding a memory limit gets the container **`OOMKilled`** with exit code `137`.
- For Spring Boot, keep the JVM heap below the container memory limit (for example `-XX:MaxRAMPercentage=75.0`) so metaspace, thread stacks, and native memory still fit.
- Kubernetes infers the **QoS class** from requests and limits: `Guaranteed`, `Burstable`, or `BestEffort`. Under node memory pressure, `BestEffort` Pods are evicted first and `Guaranteed` Pods last.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Kubernetes documentation: Pod Quality of Service Classes](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/)
- [Kubernetes documentation: Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)
- [Learnk8s: Setting the right requests and limits in Kubernetes](https://learnk8s.io/setting-cpu-memory-limits-requests)
- [Sysdig: Understanding Kubernetes Limits and Requests](https://sysdig.com/blog/kubernetes-limits-requests/)
- [Robusta: For the Love of God, Stop Using CPU Limits on Kubernetes](https://home.robusta.dev/blog/stop-using-cpu-limits)
- [Oracle: The java Command (MaxRAMPercentage)](https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html)
