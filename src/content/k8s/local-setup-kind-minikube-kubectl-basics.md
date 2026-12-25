---
title: 'Local Setup: kind, minikube and kubectl Basics'
description: How to run a real Kubernetes cluster on your laptop with kind or minikube, manage kubeconfig contexts safely, and use the everyday kubectl commands with order-service.
summary: "A local Kubernetes cluster runs a real control plane and worker node on your laptop so you can test manifests safely without a cloud bill. Choose kind for fast, throwaway, Docker-based clusters or minikube for built-in add-ons, verify your kubeconfig context before applying changes, and rely on five everyday kubectl verbs—apply, get, describe, logs and delete—to deploy and inspect your app."
pubDate: '2026-12-23T13:00:00Z'
section: k8s
topic: local-setup
tags: [kind, minikube, kubectl, kubeconfig, local-development, kubernetes]
draft: false
---

A local Kubernetes cluster runs a real control plane and one or more worker nodes right on your laptop. Instead of waiting for a shared staging environment or running up a cloud bill while you learn, you get the exact same `kube-apiserver`, scheduler and `kubelet` from [Cluster Architecture: Control Plane and Nodes](/k8s/cluster-architecture-control-plane-and-nodes/) inside a sandbox you can create in a minute and delete when you finish.

## `kind` vs `minikube`: picking a local cluster

Two official Kubernetes SIG tools dominate local development: **kind** and **minikube**. Both give you a conformant Kubernetes API, so the manifests and `kubectl` commands you write work the same way on either one. They differ in how they run nodes and what comes bundled out of the box.

**kind** (Kubernetes IN Docker) runs every Kubernetes node as a Docker container. Because containers start in seconds, creating or deleting a cluster is fast and cheap. Adding extra worker nodes takes only a short YAML config file, which makes `kind` popular for automated CI pipelines and quick throwaway experiments where you want to start from a clean slate.

**minikube** can run your cluster in Docker or Podman, or inside a virtual machine using drivers such as QEMU, Hyper-V or VirtualBox. Its standout feature for learners is a catalog of built-in add-ons—such as `ingress`, `metrics-server` and the Kubernetes `dashboard`—that you can turn on with a single `minikube addons enable` command.

A simple rule of thumb for backend developers:

- Pick **`kind`** when you want fast, repeatable, throwaway clusters, multi-node setups, or an environment that mirrors what runs in CI.
- Pick **`minikube`** when you want one-command add-ons or a VM-isolated playground for exploring Kubernetes features.

## How `kubectl` knows which cluster to talk to: `kubeconfig` and contexts

`kubectl` is not a remote shell into a server; it is an HTTP client that sends requests to a cluster's `kube-apiserver`. To know which cluster to call and how to authenticate, `kubectl` reads a **kubeconfig** file—by default `~/.kube/config`, though you can point it elsewhere with the `KUBECONFIG` environment variable or the `--kubeconfig` flag.

Inside a kubeconfig file, three pieces fit together:

- **Clusters:** the API server URL and certificate authority for each cluster.
- **Users:** the credentials (certificates or tokens) `kubectl` presents.
- **Contexts:** a named tuple linking one cluster, one user, and an optional default namespace.

When you create a cluster with `kind` or `minikube`, the tool automatically writes a new entry into `~/.kube/config` and switches your **current context** to it. Once your laptop also holds contexts for staging or production, checking your active context becomes an essential safety habit before any write command:

```bash
kubectl config current-context
kubectl config get-contexts
kubectl config use-context kind-kubeplained
```

One glance at `current-context` prevents you from accidentally applying a local experiment to a shared cluster.

```mermaid
flowchart TD
  KC["~/.kube/config"] --> CTX["Active context<br/>(kind-kubeplained)"]
  CTX --> CL["Cluster<br/>API server URL + CA"]
  CTX --> US["User<br/>client cert / token"]
  CTX --> NS["Namespace<br/>(default)"]
  CL --> API["Target cluster<br/>kube-apiserver"]
```

## Creating a cluster and loading `order-service`

Let us bring up a fresh local cluster with `kind` for our running `order-service` Spring Boot example from [Containers, Images and Why We Need Orchestration](/k8s/containers-images-and-orchestration/):

```bash
kind create cluster --name kubeplained
kubectl get nodes
```

Within roughly a minute, `kubectl get nodes` reports a single `kubeplained-control-plane` node in the `Ready` state, and `kubectl config current-context` points to `kind-kubeplained`.

There is one local-development detail that catches almost every developer the first time: the container runtime inside your `kind` node cannot see images sitting in your laptop's local Docker daemon unless you push them to a registry or load them into the cluster directly. After building `order-service:1.0.0` locally, copy it straight into the cluster:

```bash
kind load docker-image order-service:1.0.0 --name kubeplained
```

(On `minikube`, the equivalent command is `minikube image load order-service:1.0.0`.) Using a specific version tag instead of `:latest` also stops Kubernetes from trying to pull from a remote registry by default.

```mermaid
flowchart TD
  DEV["Laptop Docker daemon<br/>order-service:1.0.0"]
  DEV -->|"not visible inside node"| KIND["kind node runtime<br/>tries remote pull -> ImagePullBackOff"]
  KIND -.-> FIX["Fix: kind load docker-image<br/>order-service:1.0.0 --name kubeplained<br/>(or minikube image load)"]
  classDef fix fill:#dcfce7,stroke:#166534,stroke-width:2px,color:#14532d
  class FIX fix
```

## Five everyday `kubectl` commands

Most day-to-day developer work falls into two habits: **declarative** updates, where you hand Kubernetes a YAML file describing your desired state, and **imperative** inspection, where you ask the cluster what is actually happening. Five commands cover the majority of that loop:

```bash
kubectl apply -f order-service.yaml
kubectl get pods
kubectl describe pod <pod-name>
kubectl logs <pod-name>
kubectl delete -f order-service.yaml
```

- **`kubectl apply -f`** sends your manifest to `kube-apiserver`. As we saw in K02, `apply` returns as soon as the desired state is stored; controllers and `kubelet` reconcile the actual containers asynchronously.
- **`kubectl get`** lists resources and their high-level status—useful for checking whether `order-service` is `Pending`, `Running`, or stuck waiting for an image.
- **`kubectl describe`** prints the full configuration of one resource along with recent **Events** at the bottom, which is usually the fastest place to spot why a Pod failed to start.
- **`kubectl logs`** streams the container's standard output, so you can read Spring Boot startup lines or a stack trace directly in your terminal.
- **`kubectl delete -f`** removes the resources declared in that file. When you are completely done with the sandbox, `kind delete cluster --name kubeplained` removes the entire cluster cleanly.

With a local cluster running and these five commands under your fingers, you are ready to look closely at what Kubernetes actually schedules—starting with Pods next, followed by Deployments and deeper debugging workflows later in the series.

## Recap

- A local cluster runs a real Kubernetes control plane and node on your laptop so you can test manifests safely without a cloud bill.
- Choose **`kind`** for fast, Docker-based, throwaway or multi-node clusters; choose **`minikube`** when you want built-in add-ons or VM isolation.
- `kubectl` reads `~/.kube/config` and uses a **context** (cluster + user + namespace) to target an API server—always verify `kubectl config current-context` before changing state.
- Load locally built images into your cluster (`kind load docker-image` or `minikube image load`) so the node can start them without a remote registry.
- Five verbs—`apply`, `get`, `describe`, `logs` and `delete`—cover the core loop of deploying, inspecting and cleaning up an application.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [kind documentation: Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [minikube documentation: minikube start](https://minikube.sigs.k8s.io/docs/start/)
- [Kubernetes documentation: Command line tool (kubectl)](https://kubernetes.io/docs/reference/kubectl/)
- [Kubernetes documentation: Organizing Cluster Access Using kubeconfig Files](https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)
- [Kubernetes documentation: kubectl Quick Reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/)
- [Kubezilla: Local Kubernetes Clusters Compared: kind, minikube, k3s and k3d](https://kubezilla.io/local-kubernetes-clusters-compared-kind-minikube-k3s-k3d/)
- [kindatechnical: Your Local Lab: kind and kubectl as an API Client](https://kindatechnical.com/kubernetes-fundamentals/lesson-6-setting-up-your-first-cluster-with-minikube-and-kind)
- [SFEIR Institute: Minikube vs Kind vs K3s: Which Tool to Choose for Learning Kubernetes?](https://institute.sfeir.com/en/kubernetes-training/minikube-vs-kind-vs-k3s-comparison-kubernetes/)
