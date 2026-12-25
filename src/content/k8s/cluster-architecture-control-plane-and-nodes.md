---
title: 'Cluster Architecture: Control Plane and Nodes'
description: How a Kubernetes cluster splits into a control plane that decides and worker nodes that run your apps, traced step by step with one Spring Boot service.
summary: "A Kubernetes cluster has two halves: a control plane that stores desired state and makes global decisions, and worker nodes that run your containers. Tracing one kubectl apply for order-service shows how the API server, etcd, controller manager, scheduler, kubelet, container runtime and kube-proxy work together."
pubDate: '2026-12-23T12:00:00Z'
section: k8s
topic: cluster-architecture
tags: [architecture, control-plane, nodes, kubelet, etcd, kubernetes]
draft: false
---

A Kubernetes cluster is a group of machines split into two halves: a **control plane** that decides what should run, and **worker nodes** that run your containers. Everything in the cluster revolves around one idea: you declare the **desired state** you want, and Kubernetes runs continuous loops to bring the **actual state** in line with it.

We will trace this with the same Spring Boot backend from [the previous article](/k8s/containers-images-and-orchestration/), `order-service`, from the moment you apply its Deployment to the moment three containers are running and reachable.

## Desired state and the reconciliation loop

When you deploy to Kubernetes, you do not run imperative commands like "SSH into server 2 and start a container." You hand Kubernetes a file that describes the state you want, such as three copies of `order-service`:

```bash
kubectl apply -f order-service-deployment.yaml
```

Kubernetes saves that description and hands the work to background loops called **controllers**. Each controller watches the actual state of the cluster, compares it to the desired state, and takes small steps to close any gap. That watch-compare-act cycle is called **reconciliation**. Once you picture the cluster as reconciliation loops sharing one central store, every component has a clear job.

```mermaid
flowchart TD
  dev["kubectl apply"] --> api["kube-apiserver"]
  subgraph cp["Control plane (decides)"]
    api <--> etcd[("etcd")]
    api <--> ctrl["kube-controller-manager"]
    api <--> sched["kube-scheduler"]
  end
  api <--> kubelet["kubelet"]
  api <--> proxy["kube-proxy"]
  subgraph node["Worker node (runs)"]
    kubelet --> cri["Container runtime<br/>(containerd / CRI-O)"]
    cri --> pod["order-service Pod"]
    proxy -.->|"routes traffic"| pod
  end
  style cp stroke-dasharray: 6 4
  style node stroke-dasharray: 6 4
```

## The control plane: the cluster's decision-makers

The control plane manages cluster state and makes global decisions. Even when it runs across several machines in production for availability, it acts as one brain made of four core components.

### kube-apiserver: the single front door

Every request into the cluster—from `kubectl`, a CI pipeline, or Kubernetes's own components—goes through `kube-apiserver`. When you run `kubectl apply`, the API server authenticates you, checks permissions, validates the YAML against the Kubernetes schema, and stores the accepted Deployment.

Crucially, `kube-apiserver` is the **only** component that talks directly to `etcd`. Every other component reads and writes state through the API server, keeping validation and access rules in one place.

### etcd: the cluster's source of truth

`etcd` is a consistent key-value store that holds all cluster state: Deployments, Pods, Services, and which node each Pod belongs to. If `etcd` is lost without a backup, the cluster forgets what it should run.

Your app's business data—such as customer orders—never goes in `etcd`. That stays in your own database; `etcd` stores only cluster state.

### kube-controller-manager: the reconciliation loops

`kube-controller-manager` runs the built-in controllers that keep actual state matching desired state. After the API server saves your `order-service` Deployment asking for three replicas, the Deployment controller creates a ReplicaSet. The ReplicaSet controller sees zero Pods exist while three are desired, so it creates three Pod objects through the API server.

Those three Pods now exist as records in `etcd`, but none of them has a machine yet.

### kube-scheduler: the matchmaker

`kube-scheduler` watches the API server for Pods with no node assigned. For each `order-service` Pod, it filters out nodes without enough CPU or memory or that fail placement rules, scores the rest, and picks the best fit.

The scheduler never starts a container itself. It only writes the chosen node name onto the Pod through the API server.

Clusters on a cloud provider also run a `cloud-controller-manager` to connect Kubernetes to cloud load balancers and virtual machines, keeping cloud logic out of the core control plane.

## Worker nodes: where order-service actually runs

Worker nodes are the Linux machines that run your workloads. Each node runs three components that turn a Pod record in `etcd` into a live container.

### kubelet: the node agent

`kubelet` runs on every worker node and watches the API server for Pods assigned to its machine. Once the scheduler binds an `order-service` Pod to `worker-node-2`, that node's `kubelet` reads the Pod spec, ensures its containers stay running and healthy, and reports status back to the API server.

### Container runtime: the engine

`kubelet` delegates image pulling and container startup to a **container runtime**—usually `containerd` or `CRI-O`—through a standard interface called CRI (Container Runtime Interface). The runtime pulls your `order-service` image from the registry and starts the container process.

### kube-proxy: keeping Service traffic flowing

Pods are short-lived and get new IPs whenever they are replaced. `kube-proxy` runs on each node and maintains local network rules so traffic sent to the `order-service` Service reaches a healthy Pod. Some clusters replace `kube-proxy` with eBPF-based networking, which we will revisit later in the platform track.

## What this means for you as a backend developer

Before looking at the day-to-day takeaways, step through how those components cooperate when you run `kubectl apply` for `order-service`:

```stepwalk
k8s-apply
```

You rarely configure these components directly, yet knowing who owns what removes daily guesswork:

- **`kubectl` talks to the API server, not to nodes.** When you run `kubectl get pods` or `kubectl logs`, the API server reads from `etcd` or proxies the stream from the node's `kubelet`. You do not SSH into worker machines to deploy or inspect `order-service`.
- **Crashed containers and dead nodes are healed in different places.** If `order-service` crashes with an `OutOfMemoryError`, the local `kubelet` restarts the container on the same node. If the whole node goes offline, the control plane creates a replacement Pod and `kube-scheduler` places it on a healthy node.
- **`kubectl apply` is asynchronous.** Printing `deployment.apps/order-service configured` only means the API server saved your desired state in `etcd`. Controllers, the scheduler, and `kubelet` still need a few seconds to pull the image and start the JVM—so always check rollout status before assuming traffic is being served.

## Recap

- A Kubernetes cluster splits into a **control plane** (decides what should run) and **worker nodes** (run your containers), coordinated through **reconciliation loops**.
- On the control plane, **`kube-apiserver`** is the single front door to **`etcd`**, **`kube-controller-manager`** reconciles desired state into Pods, and **`kube-scheduler`** assigns each Pod to a fit node.
- On each worker node, **`kubelet`** manages assigned Pods, the **container runtime** pulls images and runs containers, and **`kube-proxy`** routes Service traffic to healthy Pods.
- For backend developers, `kubectl apply` only writes desired state, `kubelet` restarts crashed containers locally, and the control plane replaces Pods when a node dies.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Cluster Architecture](https://kubernetes.io/docs/concepts/architecture/)
- [Kubernetes documentation: Kubernetes Components](https://kubernetes.io/docs/concepts/overview/components/)
- [Kubernetes documentation: Nodes](https://kubernetes.io/docs/concepts/architecture/nodes/)
- [Kubernetes documentation: Controllers](https://kubernetes.io/docs/concepts/architecture/controller/)
- [KodeKloud: Kubernetes Architecture Explained: Nodes, Pods, and Clusters](https://kodekloud.com/blog/kubernetes-architecture-explained/)
- [Civo Academy: Kubernetes architecture explained: Control plane and worker nodes](https://www.civo.com/academy/kubernetes-concepts/kubernetes-architecture)
- [Red Hat: Introduction to Kubernetes architecture](https://www.redhat.com/en/topics/containers/kubernetes-architecture)
