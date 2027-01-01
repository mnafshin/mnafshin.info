---
title: 'Autoscaling: HPA and the Cluster Autoscaler'
description: How a Horizontal Pod Autoscaler adds or removes order-service Pods from CPU or custom metrics, why requests must be set first, and how the Cluster Autoscaler adds nodes only when Pods cannot be scheduled.
summary: "The Horizontal Pod Autoscaler changes the replica count of a Deployment from observed metrics, usually CPU compared with the request. It needs resource requests, a metrics source, and room on the cluster. The Cluster Autoscaler adds or removes nodes when Pods are unschedulable or nodes are underused. Scale the workload first, and let the cluster grow only when Pods stay Pending."
pubDate: '2027-01-01T11:00:00Z'
section: k8s
topic: autoscaling
tags: [hpa, autoscaling, cluster-autoscaler, kubernetes]
draft: false
---

**Autoscaling** changes capacity to match load. In Kubernetes the usual split is two controllers. The **Horizontal Pod Autoscaler (HPA)** changes how many Pods a Deployment runs. The **Cluster Autoscaler** changes how many nodes the cluster has. One scales the app. The other scales the machines.

We continue with the Spring Boot `order-service`. Article K11 set CPU and memory requests. Those requests are what make CPU-based autoscaling meaningful.

## HPA scales replicas from a metric

An HPA watches a metric and adjusts `spec.replicas`. The classic metric is average CPU utilization compared with the CPU **request**, not with the limit.

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: order-service
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: order-service
  minReplicas: 3
  maxReplicas: 12
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
```

If the Pods average well above 70% of their CPU request, the HPA raises the replica count, up to `maxReplicas`. If they stay well below, it lowers the count, down to `minReplicas`. Keep `minReplicas` at least as high as the availability you need during a rolling update.

The metrics usually come from the metrics pipeline in the cluster, commonly Metrics Server for CPU and memory. Without that pipeline, the HPA has nothing to read and does not scale.

## Requests first, limits carefully

CPU utilization is measured against the request. A Deployment with no CPU request gives the HPA no baseline for that metric. Set requests from real usage, as in K11, before you add an HPA.

A CPU limit can still throttle the container. Throttling makes latency worse while the HPA is trying to help. For `order-service`, prefer a request that matches steady usage and be cautious with a tight CPU limit.

Memory is a weaker HPA signal for a JVM. The heap grows and stays grown, so memory utilization often does not fall when traffic falls. Scale the service on CPU, request rate, or queue depth rather than on heap size.

## The Cluster Autoscaler adds nodes

The HPA can ask for 12 replicas. If the nodes have no room left, the new Pods stay `Pending`. The **Cluster Autoscaler** watches for Pods that cannot be scheduled because of insufficient CPU or memory, and asks the cloud provider for another node. When nodes stay underused and their Pods can move elsewhere, it can remove a node.

The Cluster Autoscaler does not look at CPU percentage inside a busy Pod. It looks at scheduling. A Pod that is Pending for another reason, such as a missing volume or a node selector, does not by itself mean "add a node".

Scale-down is cautious. A node is removed only when its Pods can be placed somewhere else. Pod disruption budgets, local storage, and strict affinity can block that move, which is correct when moving the Pod would break the service.

```mermaid
flowchart TD
  Load["Traffic rises"] --> HPA["HPA raises replicas"]
  HPA --> Fit{"Do the new Pods fit?"}
  Fit -->|yes| Run["Pods become Ready"]
  Fit -->|no| Pending["Pods stay Pending"]
  Pending --> CA["Cluster Autoscaler adds a node"]
  CA --> Run
```

## What autoscaling does not fix

Autoscaling does not make a slow query fast, and it does not replace readiness probes. A new Pod should receive traffic only after it is Ready, as in K09. It also does not replace a maximum. `maxReplicas` is a budget: without it, a retry storm can scale the service until the database connection pool is exhausted. Size the pool and the HPA together.

## Recap

- The **HPA** changes replica count from a metric. CPU utilization is measured against the **request**.
- Install a metrics source, and set requests before you rely on CPU autoscaling.
- The **Cluster Autoscaler** adds nodes when Pods cannot be scheduled, and removes nodes that are safely empty enough.
- `Pending` is the signal for node scale-out. High CPU inside running Pods is the signal for the HPA.
- Set `minReplicas` and `maxReplicas` from availability and from downstream limits such as the database pool.

## Sources

- Kubernetes Documentation: [Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
- Kubernetes Documentation: [HorizontalPodAutoscaler Walkthrough](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale-walkthrough/)
- Kubernetes Documentation: [Cluster Autoscaling](https://kubernetes.io/docs/concepts/cluster-administration/cluster-autoscaling/)
- Kubernetes Documentation: [Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
