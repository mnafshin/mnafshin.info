---
title: 'Debugging Apps in the Cluster: Logs, Exec, Port-Forward, and Events'
description: A calm, repeatable triage loop for debugging backend Pods in Kubernetes—moving from Events and kubectl describe to logs, port-forward, exec, and ephemeral containers.
summary: "Debugging a misbehaving Pod works best as a four-step triage loop from least to most invasive. Start with kubectl describe and Events (remembering their ~1-hour default TTL) to separate cluster-side issues like ImagePullBackOff or Pending from app crashes. Next, read stdout/stderr with kubectl logs (using --previous for CrashLoopBackOff), use kubectl port-forward to hit endpoints locally without touching Ingress, and reach for kubectl exec—or kubectl debug with an ephemeral container on distroless images—only when you need to inspect from inside the Pod."
pubDate: '2026-12-23T20:00:00Z'
section: k8s
topic: debugging
tags: [debugging, kubectl, logs, exec, port-forward, events, ephemeral-containers, kubernetes]
draft: false
---

**Debugging an application in Kubernetes** works best as a calm, repeatable triage loop that moves from the least invasive checks to the most invasive ones. Rather than jumping straight into a container shell, you inspect what Kubernetes itself observed, read what your application printed, tunnel locally to reproduce the behavior, and only then step inside the Pod. Using our running Spring Boot `order-service` example from [Pods](/k8s/pods/) and [Probes and Graceful Shutdown](/k8s/probes-and-graceful-shutdown/), each step narrows the fault without disrupting live traffic.

Follow this triage ladder from least invasive to most invasive before opening a shell inside a Pod:

```mermaid
flowchart TD
  S1["1. get / describe / events<br/>Inspect Pod status & Events"]
  S1 -->|"Pending / ImagePullBackOff"| CL["Cluster-side issue<br/>Scheduling, image tag, pull secret"]
  S1 -->|"CrashLoopBackOff / OOMKilled"| S2["2. kubectl logs --previous<br/>Read stack trace & stdout/stderr"]
  S2 -->|"need live HTTP check"| S3["3. kubectl port-forward<br/>Hit /actuator or API locally"]
  S3 -->|"still unclear"| S4["4. kubectl exec / kubectl debug<br/>Inspect or attach ephemeral container"]
```

## Step 1: Start with Pod status, `kubectl describe`, and Events

When `order-service` misbehaves, start by asking Kubernetes what it tried to do. List your Pods with `kubectl get pods` (introduced in [Local Setup and kubectl Basics](/k8s/local-setup-kind-minikube-kubectl-basics/)), then inspect a specific Pod and the namespace's recent **Events**:

```bash
kubectl get pods -l app=order-service
kubectl describe pod order-service-6c8f9b7d4-x2k9p
kubectl get events --sort-by='.lastTimestamp'
```

`kubectl describe pod` shows container statuses, restart counts, the last termination reason and exit code, probe results, and the recent Events for that Pod at the bottom. This single view separates **cluster-side failures** from **application-side crashes**:

- **Cluster-side failures** happen before your code even serves a request: `Pending` (no node fits the Pod's scheduling constraints), `ImagePullBackOff` (bad image tag or registry auth), a missing ConfigMap or Secret mount, or failing readiness and liveness probes.
- **Application-side crashes** appear as `CrashLoopBackOff` (the container starts, exits non-zero, and kubelet backs off between restarts) or `OOMKilled` with exit code `137` (the kernel killed the container for exceeding its memory limit, which we unpack in the next article on requests, limits, and QoS).

Keep one important caveat in mind: Kubernetes Events are **short-lived**. By default, the API server purges Events after roughly **1 hour** (`--event-ttl=1h`). They are great for live triage, not for investigating an incident from last night—that requires centralized logs and metrics, which we cover later in Observability.

## Step 2: Read stdout and stderr with `kubectl logs`

Once Events point to the container itself, check what `order-service` wrote to standard output and standard error. Because containerized apps log to `stdout`/`stderr`, `kubectl logs` fetches the stream without opening a shell:

```bash
# Stream live logs from a running Pod
kubectl logs -f order-service-6c8f9b7d4-x2k9p

# Read logs from the previous crashed container instance
kubectl logs --previous order-service-6c8f9b7d4-x2k9p

# Target one container (or init container) in a multi-container Pod
kubectl logs order-service-6c8f9b7d4-x2k9p -c init-db-check

# Pull recent logs across every replica matching a label selector
kubectl logs -l app=order-service --tail=50
```

The `--previous` (or `-p`) flag is the single most useful option during a `CrashLoopBackOff`. Without it, `kubectl logs` shows only the newest restart attempt—often an empty stream or a half-printed Spring Boot banner—while the actual stack trace sits in the terminated container right before it.

## Step 3: Hit the Pod locally with `kubectl port-forward`

Sometimes the logs look clean, yet callers still report errors—or you want to inspect `/actuator/health` or send a test request directly to `order-service` without going through Ingress or exposing an internal endpoint publicly. `kubectl port-forward` opens a temporary TCP tunnel from your laptop, through the Kubernetes API server, straight to a Pod:

```bash
# Forward local port 8080 to port 80 on one Pod behind the Service
kubectl port-forward svc/order-service 8080:80

# Or pin the tunnel to one specific Pod replica
kubectl port-forward pod/order-service-6c8f9b7d4-x2k9p 8080:8080
```

While that command runs, `curl http://localhost:8080/actuator/health` talks directly to `order-service` inside the cluster. If the request succeeds over `port-forward` but fails through the public URL, you immediately know the application is healthy and the problem lies in your Service, Ingress, or Gateway routing.

Treat `port-forward` strictly as a developer diagnostic tool. Because traffic flows through the API server over a single client connection, it is never meant for production traffic or shared team access.

## Step 4: Step inside with `kubectl exec`—and `kubectl debug` for distroless images

When Events, logs, and `port-forward` still leave a question—such as whether an environment variable was injected, whether a ConfigMap file mounted at the expected path, or whether in-cluster DNS resolves Postgres (see [Services and DNS](/k8s/services-and-dns/))—`kubectl exec` lets you run a command inside a running container:

```bash
kubectl exec -it order-service-6c8f9b7d4-x2k9p -- sh
```

On modern production images, however, `kubectl exec` often hits a wall. Security-hardened **minimal or distroless** Java images ship only the JVM and your JAR—no `sh`, `bash`, `curl`, or `nslookup`—so `exec` fails because there is no shell binary to run.

Instead of rebuilding your image with debug utilities, use **`kubectl debug`** to attach an **ephemeral container** (stable since Kubernetes 1.25) to the running Pod:

```bash
kubectl debug -it order-service-6c8f9b7d4-x2k9p \
  --image=busybox:1.36 \
  --target=order-service
```

An ephemeral container starts temporarily inside the existing Pod without restarting it or editing the Deployment. It shares the Pod's network namespace—so `localhost` and cluster DNS behave identically to `order-service`—and passing `--target=order-service` lets it share the target container's process namespace so you can inspect running processes and open files. Ephemeral containers are never restarted and cannot be removed individually; they disappear naturally when the Pod is recreated.

## Diagnose, never patch live Pods

`kubectl exec`, `kubectl debug`, and `kubectl port-forward` exist to **diagnose and reproduce** problems, never to hot-patch a running container. Because [Pods are ephemeral](/k8s/pods/), any file you edit or command you tweak inside a container vanishes on the next restart, scale event, or deployment—and leaves your cluster out of sync with Git. Once you find the root cause, fix the code, ConfigMap, or manifest in source control and roll out a clean replacement.

## Recap

- **Follow a four-step triage loop** from least to most invasive: `describe`/Events → `logs` → `port-forward` → `exec`/`debug`.
- **`kubectl describe pod` and Events** separate cluster-side issues (`Pending`, `ImagePullBackOff`, failed probes) from app crashes (`CrashLoopBackOff`, `OOMKilled`), but remember Events expire after about **1 hour** by default.
- **`kubectl logs --previous` (`-p`)** shows why a crashing container died before its latest restart; use `-c` for multi-container or init containers and `-l` across replicas.
- **`kubectl port-forward`** tunnels local requests straight to a Pod or Service for quick local verification without touching Ingress—never for production traffic.
- When a minimal or distroless image has no shell for `kubectl exec`, attach an **ephemeral container** with `kubectl debug --image=... --target=...`, and always apply fixes through Git rather than patching live Pods.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)
- [Kubernetes documentation: Debug Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/)
- [Kubernetes documentation: Use Port Forwarding to Access Applications in a Cluster](https://kubernetes.io/docs/tasks/access-application-cluster/port-forward-access-application-cluster/)
- [Kubernetes documentation: Ephemeral Containers](https://kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)
- [Learnk8s: A visual guide on troubleshooting Kubernetes deployments](https://learnk8s.io/troubleshooting-deployments)
- [Spacelift: How to Troubleshoot Common Kubernetes Errors](https://spacelift.io/blog/kubernetes-troubleshooting)
- [VMware Tanzu: Kubernetes debugging workflow and techniques](https://blogs.vmware.com/tanzu/learningpaths-kubernetes-debugging-workflow-and-techniques/)
