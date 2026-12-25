---
title: 'Services and DNS'
description: How Kubernetes Services give ephemeral Pods a stable virtual IP and DNS name, how CoreDNS resolves service names across namespaces, and why L4 load balancing matters for gRPC and HTTP/2.
summary: "A Kubernetes Service provides a stable virtual IP (ClusterIP) and DNS name in front of ephemeral Pods, using label selectors and EndpointSlices to route traffic only to Ready instances. CoreDNS automatically maps every Service to a predictable name—such as order-service within the same namespace or order-service.orders.svc.cluster.local across namespaces—so backend apps never hardcode IP addresses. Most microservices use ClusterIP (with NodePort, LoadBalancer, and Headless Services covering external access and direct Pod discovery), keeping in mind that ClusterIP load-balances at Layer 4 per TCP connection, which can pin long-lived HTTP/2 or gRPC connections to a single Pod."
pubDate: '2026-12-23T16:00:00Z'
section: k8s
topic: services
tags: [services, dns, coredns, clusterip, networking, kubernetes]
draft: false
---

A Kubernetes **Service** gives a changing group of Pods one stable virtual IP address and one stable DNS name. In [Pods](/k8s/pods/) and [Deployments, ReplicaSets, Rolling Updates and Rollback](/k8s/deployments-replicasets-rolling-updates-and-rollback/), we saw that Pods are ephemeral: every crash, scale-out, or rolling update replaces them with new Pods that have brand-new IP addresses. A Service decouples callers from those shifting IPs so backend microservices can talk to each other reliably without ever tracking individual containers.

## How a Service finds Pods: selectors and EndpointSlices

A Service does not hardcode Pod IP addresses. Instead, it declares a **label selector** (such as `app: order-service`), and Kubernetes continuously watches for Pods carrying matching labels.

Behind the scenes, Kubernetes records the live IP addresses of those matching Pods in **EndpointSlice** objects. Crucially, a Service routes traffic only to Pods that are **Ready**. When a new Pod finishes starting up during a rolling update, its IP appears in the EndpointSlice and starts receiving traffic; when an old Pod begins shutting down or fails its readiness check, its IP is removed automatically.

On every worker node, `kube-proxy` (introduced in [Cluster Architecture: Control Plane and Nodes](/k8s/cluster-architecture-control-plane-and-nodes/)) watches Services and EndpointSlices and programs the node's networking rules. When another Pod sends traffic to the Service's virtual IP, the node forwards that connection straight to one of the Ready backing Pods.

## A Service manifest for order-service

Here is a Service manifest for our Spring Boot `order-service` Deployment, whose Pods carry the label `app: order-service` and listen on port `8080`:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: order-service
spec:
  selector:
    app: order-service
  ports:
    - name: http
      port: 80
      targetPort: 8080
```

Notice three practical details:

- **`selector`** matches the labels in your Deployment's Pod template. If there is a typo here, the Service is still created, but its EndpointSlice stays empty and requests time out.
- **`port` vs `targetPort`:** `port` (`80`) is the port callers use when talking to the Service; `targetPort` (`8080`) is the port your Spring Boot process actually listens on inside the container. Separating the two lets callers use standard port `80` while your container runs safely as a non-root process on `8080`.
- **Default type:** Because `spec.type` is omitted, Kubernetes creates a `ClusterIP` Service automatically.

## Cluster DNS with CoreDNS

Hardcoding even a stable virtual IP in configuration files is brittle, because deleting and recreating a Service assigns a new IP. Kubernetes solves this with **CoreDNS**, an internal DNS server that watches the Kubernetes API and automatically publishes DNS records for every Service.

Suppose `checkout-service` needs to call `order-service`:

- **Same namespace:** `checkout-service` simply calls `http://order-service`. Kubernetes injects DNS search domains into every Pod's `/etc/resolv.conf`, so the short name resolves to `order-service`'s ClusterIP automatically.
- **Different namespace:** If `order-service` lives in the `orders` namespace and `checkout-service` runs in `checkout`, the caller uses the fully qualified name `http://order-service.orders.svc.cluster.local` (or the shorthand `http://order-service.orders`).

For a backend developer, this keeps application configuration remarkably clean: your Spring Boot `application.yml` points to `http://order-service` and works identically in your local `kind` cluster ([Local Setup](/k8s/local-setup-kind-minikube-kubectl-basics/)), staging, and production.

```mermaid
flowchart TD
  CALL["checkout-service Pod<br/>calls http://order-service"]
  CALL -->|"1. DNS lookup"| DNS["CoreDNS<br/>order-service.orders.svc.cluster.local"]
  DNS -->|"2. returns virtual IP"| CIP["ClusterIP<br/>10.96.42.10:80"]
  CIP -->|"3. kube-proxy rules"| ES["EndpointSlice<br/>Ready Pods only"]
  ES --> P1["order-service Pod A"]
  ES --> P2["order-service Pod B"]
```

## Service types: ClusterIP, NodePort, LoadBalancer, and Headless

Kubernetes offers a small set of Service types depending on who needs to reach your Pods:

- **`ClusterIP` (default):** Assigns an internal virtual IP reachable only from inside the cluster. Almost every backend microservice—such as `order-service`—uses `ClusterIP`.
- **`NodePort`:** Builds on `ClusterIP` by opening the same high port (by default in the `30000–32767` range) on every worker node's IP address. It is handy for quick local tests or sitting behind an external load balancer, but rarely exposed directly to end users in production.
- **`LoadBalancer`:** Asks the cluster's cloud controller to provision an external load balancer with a reachable IP address that forwards traffic to your Service. Provisioning one external load balancer per microservice quickly becomes costly, so HTTP APIs usually stay `ClusterIP` behind a shared Ingress or Gateway API (the topic of the next article).
- **Headless Service (`clusterIP: None`):** Skips the virtual IP altogether. When a client looks up a Headless Service in CoreDNS, DNS returns the individual IP addresses of all Ready backing Pods instead of a single virtual IP. This is essential for databases and clustered workloads that need to address a specific Pod directly, which we will revisit when covering StatefulSets.

## One backend gotcha: L4 load balancing with HTTP/2 and gRPC

Default `ClusterIP` load balancing works at **Layer 4 (TCP connection level)**, not Layer 7 (individual HTTP requests). When `kube-proxy` sees a new TCP connection to `order-service`, it picks one Ready Pod and keeps routing that entire connection there until it closes.

For classic short-lived HTTP/1.1 calls, connections open and close frequently enough that traffic spreads reasonably well across replicas. With **HTTP/2** or **gRPC**, however, clients typically open a single long-lived TCP connection and multiplex thousands of requests over it. If `checkout-service` opens one gRPC channel to `order-service`, every request sticks to the single Pod chosen when that connection opened—even if you scale `order-service` up to ten replicas.

Handling long-lived connections evenly requires **Layer 7 (per-request) load balancing**—through an Ingress or Gateway API at the edge, client-side load balancing, or an L7 proxy such as Envoy in a service mesh later in the platform track.

Step through why a long-lived gRPC channel sticks to one Pod on L4 `ClusterIP`, then switch to **With fix** to see L7 per-request balancing:

```stepwalk
k8s-grpc-l4
```

## Recap

- A **Service** provides a stable virtual IP and DNS name in front of ephemeral Pods whose IPs change on every restart or rolling update.
- Services match Pods via **label selectors** and track live, **Ready** Pod IPs automatically in **EndpointSlices**.
- **`port`** is what callers dial on the Service; **`targetPort`** is the port your application container listens on.
- **CoreDNS** lets services call each other by name—`http://order-service` within a namespace or `http://order-service.orders.svc.cluster.local` across namespaces.
- Most internal microservices use **`ClusterIP`**; **`NodePort`** and **`LoadBalancer`** expose traffic externally, while **Headless Services** (`clusterIP: None`) return individual Pod IPs directly via DNS.
- `ClusterIP` load-balances at **Layer 4 (per TCP connection)**, so long-lived HTTP/2 or gRPC connections can stick to one Pod unless you add Layer 7 load balancing.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes documentation: DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes documentation: EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Aptakube: Kubernetes Service Types: ClusterIP vs NodePort vs LoadBalancer](https://aptakube.com/blog/kubernetes-service-types-clusterip-nodeport-loadbalancer)
- [Spacelift: Kubernetes Service – What It is, Types & Examples](https://spacelift.io/blog/kubernetes-service)
- [KodeKloud: Service Discovery and DNS Overview](https://notes.kodekloud.com/docs/Kubernetes-Networking-Deep-Dive/Kubernetes-Services/Service-Discovery-and-DNS-Overview/page)
