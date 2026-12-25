---
title: 'Ingress and Gateway API'
description: How Kubernetes routes external HTTP and HTTPS traffic into internal Services using Ingress and its modern, role-oriented successor, Gateway API.
summary: "Ingress and Gateway API are Kubernetes's Layer 7 entry points for routing external HTTP and HTTPS traffic into internal ClusterIP Services by hostname and URL path. An Ingress resource pairs declarative routing rules with an Ingress Controller, but its frozen API relies heavily on vendor-specific annotations and mixes platform listeners with application routes. Gateway API replaces that single object with a role-oriented split—GatewayClass, Gateway, and HTTPRoute—so platform teams manage entry points and TLS while backend developers own portable HTTPRoute manifests with native features like header matching and weighted traffic splitting."
pubDate: '2026-12-23T17:00:00Z'
section: k8s
topic: networking
tags: [ingress, gateway-api, httproute, networking, kubernetes]
draft: false
---

**Ingress** and **Gateway API** are Kubernetes's Layer 7 (HTTP and HTTPS) entry points for routing external traffic into your cluster's Services. In [Services and DNS](/k8s/services-and-dns/), we saw that most microservices use a `ClusterIP` Service, which is reachable only inside the cluster. Giving every microservice its own `LoadBalancer` Service does not scale: each one provisions a separate external IP and load balancer, and it operates at Layer 4, so it cannot inspect HTTP hostnames, route by URL path, or share TLS termination across multiple services under one domain. Ingress and Gateway API solve this by placing an HTTP-aware router in front of your internal `ClusterIP` Services.

## How Ingress works: rules plus a controller

A Kubernetes **Ingress** (`networking.k8s.io/v1`) is a declarative object that maps external HTTP hostnames and URL paths to internal Services, and optionally points to a Kubernetes Secret holding a TLS certificate.

An Ingress manifest by itself does not route a single packet. You also need an **Ingress Controller**—a reverse proxy or load balancer running in the cluster (such as NGINX, Traefik, or an Envoy-based controller) that watches Ingress objects and translates them into live routing rules. The `ingressClassName` field tells Kubernetes which controller should pick up your manifest.

Here is an Ingress manifest exposing our Spring Boot `order-service` (`ClusterIP` on port `80`) at `https://api.shop.example/orders`:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: order-ingress
spec:
  ingressClassName: nginx
  tls:
    - hosts:
        - api.shop.example
      secretName: shop-tls
  rules:
    - host: api.shop.example
      http:
        paths:
          - path: /orders
            pathType: Prefix
            backend:
              service:
                name: order-service
                port:
                  number: 80
```

When a client requests `https://api.shop.example/orders/42`, the Ingress Controller terminates TLS using `shop-tls`, matches the hostname `api.shop.example` and path prefix `/orders`, and forwards the HTTP request to the `order-service` Service on port `80`. Notice that `order-service` itself stays a plain `ClusterIP` Service—your Spring Boot app never needs to know about public IPs or external TLS certificates.

## Why Ingress hit its limits

Ingress served Kubernetes well for years, and the API remains supported with no removal planned. However, the Ingress API is **frozen**: Kubernetes no longer adds new features to it, and the community `ingress-nginx` controller was retired in March 2026. Three everyday pain points drove the ecosystem toward a replacement:

- **Annotation sprawl:** The Ingress spec only models basic host, path, and TLS rules. Anything else—request timeouts, header-based routing, URL rewrites, or weighted canary splits—requires controller-specific `metadata.annotations`. If your platform switches controllers, those annotations break.
- **Mixed ownership:** A single Ingress manifest bundles platform concerns (which entry point, ports, and TLS certificates to expose) together with application concerns (which URL path maps to your microservice). In a multi-team cluster, sharing one domain across dozens of services becomes fragile.
- **HTTP-only focus:** Ingress was built around basic HTTP/HTTPS paths and has no clean, standard way to express richer routing rules across protocols.

## Gateway API: splitting platform entry points from app routes

**Gateway API** (`gateway.networking.k8s.io/v1`) is Kubernetes's modern, portable successor to Ingress. Instead of cramming every networking concern into one object, it splits configuration along the actual team boundaries in a company platform:

- **`GatewayClass`** (infrastructure provider): defines a type of gateway implementation—such as Envoy Gateway, Cilium, or Istio—and the controller responsible for it.
- **`Gateway`** (platform or cluster team): requests the actual network entry point, including ports, protocols, allowed hostnames, and TLS listeners. One shared `Gateway` can serve an entire domain like `api.shop.example`.
- **`HTTPRoute`** (application developer): defines how HTTP traffic arriving at a `Gateway` routes to your backend Services based on paths, headers, query parameters, or traffic weights.

As a backend developer, **`HTTPRoute` is the resource you actually own** and commit alongside your Deployment and Service. You do not provision load balancers or touch cluster TLS certificates—you simply attach your `HTTPRoute` to the platform's shared `Gateway` using `parentRefs`.

Here is an `HTTPRoute` for `order-service` that routes `/orders` and shifts 10% of traffic to a new `order-service-v2` Service:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: order-route
spec:
  parentRefs:
    - name: shop-gateway
      namespace: gateway-system
  hostnames:
    - api.shop.example
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /orders
      backendRefs:
        - name: order-service
          port: 80
          weight: 90
        - name: order-service-v2
          port: 80
          weight: 10
```

Look at what improved compared to Ingress. The platform team owns `shop-gateway` in the `gateway-system` namespace (including its listeners and TLS), while your team owns `order-route` in your application namespace. Better yet, weighted traffic splitting is a first-class `weight` field in the spec—not a brittle vendor annotation—so the same manifest works across any conformant Gateway API controller.

Compare the single-object Ingress path with Gateway API's role-separated resources:

```mermaid
flowchart TD
  subgraph ING["Ingress (one resource)"]
    C1["Client"] --> IC["Ingress Controller<br/>+ Ingress rules"]
    IC --> S1["order-service"]
    S1 --> P1["Pods"]
  end
  subgraph GW["Gateway API (split by role)"]
    C2["Client"] --> G["Gateway<br/>[cluster / platform team]"]
    GC["GatewayClass<br/>[platform team]"] -.->|"defines"| G
    G --> HR["HTTPRoute<br/>[app team · 90/10 split]"]
    HR -->|"90%"| V1["order-service-v1"]
    HR -->|"10%"| V2["order-service-v2"]
  end
  style ING stroke-dasharray: 6 4
  style GW stroke-dasharray: 6 4
```

## Which one should you use as a backend developer?

You will still encounter `Ingress` manifests in established clusters, so you need to know how to read their host, path, and `ingressClassName` rules when debugging production traffic. For new services and modern internal platforms (such as those built on Envoy Gateway, Cilium, or Istio), standardize on **Gateway API** and `HTTPRoute`. The clean split between platform-managed `Gateway` listeners and developer-owned `HTTPRoute` manifests matches how real backend teams ship services safely without stepping on each other's edge configuration.

## Recap

- **Ingress** and **Gateway API** provide Layer 7 (HTTP/HTTPS) routing from outside the cluster into internal `ClusterIP` Services by hostname and URL path.
- An **Ingress** object defines routing rules only; an **Ingress Controller** watches those rules and configures the underlying proxy or load balancer.
- Because the Ingress API is frozen and lacks native support for features like header matching or traffic splitting, teams had to rely on non-portable controller annotations and mix platform and app settings in one object.
- **Gateway API** splits responsibilities by role: `GatewayClass` for the controller type, `Gateway` for platform-managed listeners and TLS, and `HTTPRoute` for developer-owned routing rules.
- Learn to read `Ingress` for existing clusters, and default to `HTTPRoute` on new platforms for portable, annotation-free HTTP routing.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [Kubernetes documentation: Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/)
- [Kubernetes Gateway API documentation: API Overview](https://gateway-api.sigs.k8s.io/docs/concepts/api-overview/)
- [Kubernetes Gateway API documentation: HTTP Routing](https://gateway-api.sigs.k8s.io/guides/http-routing/)
- [Isovalent: Kubernetes Ingress vs Gateway API](https://isovalent.com/blog/post/ingress-vs-gateway-api/)
- [kgateway: Exploring the Gateway API's HTTPRoute](https://kgateway.dev/blog/exploring-gateway-api-httproute/)
- [CNCF Blog: What carries over from NGINX to Gateway API, and what comes next](https://www.cncf.io/blog/2026/12/14/what-carries-over-from-nginx-to-gateway-api-and-what-comes-next/)
