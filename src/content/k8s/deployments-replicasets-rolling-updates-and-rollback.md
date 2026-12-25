---
title: 'Deployments, ReplicaSets, Rolling Updates and Rollback'
description: How Kubernetes Deployments manage ReplicaSets and Pods, how rolling updates replace your Spring Boot app without downtime, and how rollbacks work—and what they do not undo.
summary: "A Deployment is the standard Kubernetes controller for stateless backend services, managing a three-layer hierarchy of Deployment → ReplicaSet → Pods. A ReplicaSet keeps a desired number of identical Pods running via label selectors, while the Deployment creates new ReplicaSets on every Pod template change to perform zero-downtime rolling updates (tuned with maxSurge and maxUnavailable) and fast rollbacks via kubectl rollout undo—though rollbacks restore only the Pod template, never backward-incompatible database migrations."
pubDate: '2026-12-23T15:00:00Z'
section: k8s
topic: deployments
tags: [deployments, replicasets, rolling-updates, rollback, kubectl, kubernetes]
draft: false
---

A **Deployment** is the standard Kubernetes controller for running stateless backend services. In [Pods: The Smallest Deployable Unit in Kubernetes](/k8s/pods/), we saw that Pods are ephemeral: if a worker node dies, a bare Pod is gone for good. A Deployment gives you both self-healing and safe releases through a three-layer hierarchy—**Deployment → ReplicaSet → Pods**—so you declare the desired state once and let the [control plane](/k8s/cluster-architecture-control-plane-and-nodes/) maintain it.

## The three-layer hierarchy: Deployment, ReplicaSet, Pod

Each layer in this stack has one clear job:

- **Pod:** runs your container, such as a single Spring Boot `order-service` instance.
- **ReplicaSet:** ensures that a specified number of identical Pods are running at all times. It finds its Pods using a label selector (`matchLabels`) and creates or deletes Pods whenever the actual count drifts from the desired count.
- **Deployment:** sits above ReplicaSets to manage *versions*. Instead of editing a ReplicaSet in place, a Deployment creates a fresh ReplicaSet whenever your Pod template changes and coordinates the gradual handoff from the old version to the new one.

As a backend developer, you almost never write a bare `kind: Pod` or standalone `kind: ReplicaSet` manifest. You declare a **Deployment**, and Kubernetes creates and manages the ReplicaSets and Pods underneath it.

```mermaid
flowchart TD
  DEP["Deployment<br/>order-service (desired: 3)"]
  DEP -->|"owns & updates"| RS["ReplicaSet<br/>order-service-6c8f9b7d4"]
  RS --> P1["Pod 1"]
  RS --> P2["Pod 2"]
  RS --> P3["Pod 3"]
```

## A Deployment manifest for order-service

Here is a Deployment manifest for our Spring Boot `order-service` running three replicas of version `1.2.0` (building on the container image tags from [Containers, Images and Why We Need Orchestration](/k8s/containers-images-and-orchestration/)):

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
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels:
        app: order-service
    spec:
      containers:
        - name: order-service
          image: order-service:1.2.0
          ports:
            - containerPort: 8080
```

Four parts of this manifest drive everything that follows:

- **`spec.replicas`** sets how many Pods should run.
- **`spec.selector.matchLabels` and `spec.template.metadata.labels`** must match so the Deployment and its child ReplicaSet know which Pods belong to them. Behind the scenes, the Deployment controller also adds a `pod-template-hash` label to each ReplicaSet and its Pods so two versions never claim each other's Pods.
- **`spec.template`** is the Pod blueprint. Crucially, a new rollout is triggered **only when `spec.template` changes** (such as a new image tag or environment variable). Changing `spec.replicas` scales the current ReplicaSet up or down without creating a new revision.
- **`spec.strategy`** defines how Kubernetes replaces old Pods with new ones during a release.

## How a rolling update works step by step

Suppose you ship `order-service:1.3.0` and apply the updated manifest with `kubectl apply` (from [Local Setup: kind, minikube and kubectl Basics](/k8s/local-setup-kind-minikube-kubectl-basics/)). Because `spec.template` changed, the Deployment controller starts a **rolling update**:

1. **Create a new ReplicaSet:** Kubernetes creates a second ReplicaSet for `order-service:1.3.0` while the original `1.2.0` ReplicaSet still runs all three Pods.
2. **Scale up the new version within `maxSurge`:** With `replicas: 3`, `maxSurge: 1`, and `maxUnavailable: 0`, Kubernetes starts one new `1.3.0` Pod—bringing the temporary total to four Pods—without terminating any `1.2.0` Pod yet.
3. **Wait for readiness, then scale down the old version:** Kubernetes waits until the new `1.3.0` Pod reports **Ready** before terminating one `1.2.0` Pod, keeping three healthy Pods serving traffic at all times. (Kubernetes decides when a Pod is ready to accept traffic using readiness probes, which we will explore in detail later in the series.)
4. **Repeat until complete:** The controller keeps stepping the new ReplicaSet up and the old ReplicaSet down until all three Pods run `1.3.0` and the `1.2.0` ReplicaSet sits at `0` replicas.

If you omit `spec.strategy`, Kubernetes uses `RollingUpdate` by default with `maxSurge: 25%` and `maxUnavailable: 25%`. The only built-in alternative is `strategy.type: Recreate`, which terminates *all* existing Pods before creating any new ones. `Recreate` causes brief downtime, so reserve it for workloads where two versions truly cannot run side by side—such as a development service holding an exclusive lock.

Walk through a zero-downtime rolling update (`maxSurge: 1`, `maxUnavailable: 0`) from `1.2.0` to `1.3.0` and what `kubectl rollout undo` does if `1.3.0` misbehaves:

```stepwalk
k8s-rolling-update
```

## Inspecting rollouts and rolling back

During or after a release, three `kubectl rollout` commands cover day-to-day verification and recovery:

```bash
kubectl rollout status deployment/order-service
kubectl rollout history deployment/order-service
kubectl rollout undo deployment/order-service
```

`kubectl rollout status` streams progress until the rollout succeeds (or fails if a new Pod cannot become ready). `kubectl rollout history` lists past revisions, and `kubectl rollout undo`—optionally with `--to-revision=<number>`—reverts to an earlier release.

Rollbacks are fast because Kubernetes does not delete old ReplicaSets right away: by default, `spec.revisionHistoryLimit` keeps the last **10** old ReplicaSets scaled to `0`. When you run `kubectl rollout undo`, the Deployment controller simply scales the previous ReplicaSet back up to `3` and scales the faulty ReplicaSet down to `0`, following the same rolling update rules.

One practical backend gotcha is worth remembering: **`kubectl rollout undo` restores only the Pod template** (container image, environment variables, arguments). It cannot undo external state changes. If `order-service:1.3.0` ran a Flyway or Liquibase migration that dropped a column `1.2.0` still queries, rolling back the Deployment will leave `1.2.0` failing against the new database schema. Keep database migrations backward-compatible with the currently running release so a rollback stays safe.

## Recap

- A **Deployment** manages **ReplicaSets**, which in turn keep a desired number of identical **Pods** running via label selectors.
- Declare a **Deployment** rather than bare Pods or standalone ReplicaSets so you get both self-healing and versioned releases.
- Only changes to **`spec.template`** trigger a new rollout; scaling `spec.replicas` updates the active ReplicaSet in place.
- **`RollingUpdate`** (default: `25%` `maxSurge`, `25%` `maxUnavailable`) replaces Pods incrementally as new ones become Ready, while **`Recreate`** stops all old Pods first.
- Kubernetes retains old ReplicaSets at `0` replicas (default `revisionHistoryLimit: 10`) so **`kubectl rollout undo`** can revert quickly—but it restores only the Pod template, not incompatible database migrations.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes documentation: ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Kubernetes documentation: Update a Deployment Without Downtime](https://kubernetes.io/docs/tasks/run-application/update-deployment-rolling/)
- [Spacelift: Kubernetes Rolling Updates for Reliable Deployments](https://spacelift.io/blog/kubernetes-rolling-update)
- [OpenObserve: Kubernetes Deployments Explained: YAML, Rolling Updates, Rollbacks, and Strategies](https://openobserve.ai/blog/kubernetes-deployment/)
- [KodeKloud: Rolling Updates and Rollbacks](https://notes.kodekloud.com/docs/Certified-Kubernetes-Administrator-CKA/Application-Lifecycle-Management/Rolling-Updates-and-Rollbacks/page)
