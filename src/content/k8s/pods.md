---
title: 'Pods: The Smallest Deployable Unit in Kubernetes'
description: What a Kubernetes Pod actually is, how containers share a network and volumes inside it, when to use init and sidecar containers, and why Pods are ephemeral.
summary: "A Pod is the smallest deployable unit in Kubernetes—a thin logical host that wraps one main container (or a few tightly coupled helpers) with a shared IP address, localhost port space, and optional shared volumes. Stick to one app container per Pod so services scale independently, use init containers for one-shot startup tasks and sidecar containers for ongoing helpers, and treat every Pod as ephemeral: never rely on its IP or run bare Pods in production when a controller can replace them for you."
pubDate: '2026-12-23T14:00:00Z'
section: k8s
topic: pods
tags: [pods, containers, init-containers, sidecar, pod-lifecycle, kubernetes]
draft: false
---

A **Pod** is the smallest deployable unit you can create and manage in Kubernetes. Even though your code is packaged as a container image—as we saw in [Containers, Images and Why We Need Orchestration](/k8s/containers-images-and-orchestration/)—Kubernetes never schedules a raw container directly onto a machine. Instead, it wraps one container, or occasionally a small group of tightly coupled containers, inside a Pod. Think of a Pod as a lightweight logical host: every container inside it lands on the same worker node, starts and stops together, and shares a common environment.

## Why Kubernetes wraps containers in a Pod

If a container already isolates a process, why add another wrapper? Because backend services sometimes need a helper process right beside the main app without baking both tools into one bloated image. A Pod gives its containers two shared resources:

- **Shared networking:** Every Pod gets one unique IP address on the cluster network. Its containers share that network namespace and port space, so they talk over `localhost`. That also means two containers in the same Pod cannot bind to the same port—if `order-service` listens on `8080`, no other container in that Pod can claim `8080`.
- **Shared storage:** A Pod can declare volumes—such as a temporary `emptyDir` directory—and mount them into multiple containers, letting one write logs or config files while another reads them locally.

Each container still keeps its own image, filesystem and process view, while the Pod acts as the scheduling boundary placed onto a node from [Cluster Architecture: Control Plane and Nodes](/k8s/cluster-architecture-control-plane-and-nodes/).

## One app container per Pod—plus init and sidecar helpers

For backend developers, the default rule is simple: **run one main application container per Pod**. Do not bundle `order-service` with its database or with `payment-service` inside one Pod. Containers in a Pod scale, deploy and restart as a single unit, so scaling `order-service` under load would needlessly duplicate the database too.

Multi-container Pods are reserved for tightly coupled helpers that share your app's lifecycle:

- **Init containers** run sequentially to completion *before* the main container starts. Use them for one-shot setup—such as fetching startup configuration into a shared volume or waiting for a dependency—without adding extra CLI tools to your Spring Boot image. If an init container fails, `kubelet` retries it until it succeeds (unless `restartPolicy` is `Never`).
- **Sidecar containers** run *alongside* the main container for the Pod's lifetime, such as a log shipper or local proxy. In modern Kubernetes (stable since v1.33), native sidecars are declared in `initContainers` with `restartPolicy: Always`, so they start before your app container, stay running beside it, and shut down only after your app exits.

```mermaid
flowchart TD
  subgraph POD["Pod boundary (shared IP: 10.244.1.14)"]
    INIT["Init container<br/>wait-for-db (runs first)"]
    APP["order-service<br/>localhost:8080"]
    SIDE["Sidecar helper<br/>ships logs / proxies"]
    VOL[("Shared emptyDir<br/>/var/log/orders")]
    INIT -->|"exits 0"| APP
    APP <-->|"localhost"| SIDE
    APP --> VOL
    SIDE --> VOL
  end
  style POD stroke-dasharray: 6 4
```

## Reading a Pod manifest for `order-service`

Continuing our Spring Boot `order-service` from [Local Setup: kind, minikube and kubectl Basics](/k8s/local-setup-kind-minikube-kubectl-basics/), here is a minimal Pod manifest with an init container and a shared volume:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: order-service-pod
  labels:
    app: order-service
spec:
  restartPolicy: Always
  volumes:
    - name: runtime-config
      emptyDir: {}
  initContainers:
    - name: prepare-config
      image: busybox:1.36
      command: ['sh', '-c', 'echo "banner=ready" > /config/app.properties']
      volumeMounts:
        - name: runtime-config
          mountPath: /config
  containers:
    - name: order-service
      image: order-service:1.0.0
      ports:
        - containerPort: 8080
      volumeMounts:
        - name: runtime-config
          mountPath: /config
```

Four fields matter most here. `metadata.labels` attaches key-value tags that controllers and Services use to select this Pod. `spec.volumes` declares Pod-level storage so both containers can mount `/config`. `ports.containerPort` documents the port Spring Boot listens on, and `spec.restartPolicy` controls how `kubelet` reacts when a container exits.

## Pod lifecycle: phases, container states and restarts

Kubernetes tracks both the high-level **Pod phase** (`status.phase`) and each **container state**:

- **Pod phases:** `Pending` (accepted by the API server, waiting to be scheduled or pulling images), `Running` (bound to a node, containers created, at least one running or restarting), `Succeeded` (all containers exited `0` and will not restart), `Failed` (all containers terminated and at least one exited non-zero), or `Unknown` (node communication lost).
- **Container states** (shown in `kubectl describe pod`): `Waiting` (pulling an image, mounting config, or pausing before a restart), `Running` (executing normally), and `Terminated` (exited with a code and reason).

Note that `CrashLoopBackOff` in `kubectl get pods` is a display status, not a Pod phase—it means a container is `Waiting` between exponential-backoff restarts. `spec.restartPolicy`—`Always` (default), `OnFailure`, or `Never`—tells `kubelet` whether to restart a stopped container on that node.

## Pods are ephemeral—why you rarely create bare Pods

Step through a Pod's lifecycle from `Pending` to container restarts and full replacement:

```stepwalk
k8s-pod-lifecycle
```

The essential backend mental model is that **Pods are mortal**. Each Pod gets a unique UID and IP address when created. If your Java process crashes, `kubelet` restarts the container inside the same Pod. If the worker node dies, or the Pod is deleted, that Pod is gone for good—Kubernetes never moves an existing Pod to another node or preserves its IP.

Because Pods are disposable, never hardcode a Pod IP and almost never apply bare `kind: Pod` manifests in production. Instead, put your Pod spec as a template inside a controller—usually a **Deployment**—which creates fresh replacement Pods automatically. We will build that next.

## Recap

- A **Pod** is the smallest deployable unit in Kubernetes: a logical host giving its containers a shared IP, `localhost` port space and optional shared volumes.
- Stick to **one app container per Pod** so each service scales and deploys independently.
- Use **init containers** for one-shot startup tasks and **sidecar containers** (`initContainers` with `restartPolicy: Always`) for helpers running beside your app.
- Read a Pod's health through its five phases (`Pending`, `Running`, `Succeeded`, `Failed`, `Unknown`), three container states (`Waiting`, `Running`, `Terminated`) and `restartPolicy`.
- Pods are **ephemeral**: a dead Pod is never resurrected on another node, so let a controller such as a Deployment manage them in production.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Pods](https://kubernetes.io/docs/concepts/workloads/pods/)
- [Kubernetes documentation: Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Kubernetes documentation: Init Containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/)
- [Kubernetes documentation: Sidecar Containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)
- [Sysdig: What is a Kubernetes Pod?](https://www.sysdig.com/learn-cloud-native/what-is-a-kubernetes-pod)
- [phoenixNAP: What are Kubernetes Pods and How Do They Work?](https://phoenixnap.com/kb/kubernetes-pod)
- [Civo: Kubernetes Pods Explained: What They Are and How to Use Them](https://www.civo.com/academy/kubernetes-objects/introduction-to-kubernetes-pods)
