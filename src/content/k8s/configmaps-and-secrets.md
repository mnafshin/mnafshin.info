---
title: 'ConfigMaps and Secrets'
description: How backend applications consume non-sensitive configuration and sensitive credentials in Kubernetes without baking settings into container images.
summary: "ConfigMaps and Secrets let you promote the exact same container image across dev, staging, and production by injecting environment-specific settings at runtime. Pods consume them either as environment variables (read once at startup) or as mounted files (which are safer for secrets and pair naturally with Spring Boot's configtree). Because Base64 in a Secret is encoding rather than encryption—and mutating live config causes drift—teams keep raw Secrets out of Git, mark config objects immutable, and trigger clean Deployment rollouts when values change."
pubDate: '2026-12-23T18:00:00Z'
section: k8s
topic: configuration
tags: [configmaps, secrets, configuration, spring-boot, kubernetes]
draft: false
---

**ConfigMaps** and **Secrets** are Kubernetes's built-in objects for injecting environment-specific configuration into your containers at runtime. In [Containers, Images, and Orchestration](/k8s/containers-images-and-orchestration/), we saw that a container image should be built once and promoted unchanged. You want to deploy the exact same `order-service:1.3.0` image to dev, staging, and production—changing only its database URL, timeouts, feature flags, or credentials between clusters. ConfigMaps and Secrets keep those settings outside the image so your artifact stays portable.

## ConfigMaps vs. Secrets: what goes where

Both objects store key-value pairs (up to 1 MiB per object) in the Kubernetes API, but they exist for different kinds of data:

- **ConfigMap:** non-sensitive configuration such as log levels, feature flags, downstream timeouts, or an entire `application.yaml` file.
- **Secret:** sensitive values such as database passwords, API keys, or TLS certificates.

Here are a ConfigMap and a Secret for our Spring Boot `order-service`:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: order-service-config
data:
  ORDER_TIMEOUT_MS: "3000"
  FEATURE_EXPRESS_CHECKOUT: "true"
  application.yaml: |
    logging:
      level:
        com.shop.orders: INFO
---
apiVersion: v1
kind: Secret
metadata:
  name: order-service-secret
type: Opaque
stringData:
  db-password: "replace-via-secrets-manager"
```

Two details matter immediately. First, a Secret's `data` field stores values in Base64, while `stringData` is a write-only convenience field that Kubernetes Base64-encodes for you when storing the object. Second—and this trips up many teams—**Base64 is encoding, not encryption**. Anyone with read access to the Secret can decode it with a single `base64 -d` command. Never commit real Secret manifests to Git. In production, platform teams populate Kubernetes Secrets from a dedicated secrets manager (such as HashiCorp Vault or an External Secrets Operator) and enable encryption at rest—topics that belong to our SecurityPlained track rather than day-to-day Pod usage.

## Way 1: Environment variables (`env` and `envFrom`)

The simplest way for a [Pod](/k8s/pods/) to consume a ConfigMap or Secret is through environment variables. You can bulk-load every key from a ConfigMap using `envFrom`, and pull specific keys from a Secret using `env` with `valueFrom`:

```yaml
spec:
  containers:
    - name: order-service
      image: ghcr.io/shop/order-service:1.3.0
      envFrom:
        - configMapRef:
            name: order-service-config
      env:
        - name: SPRING_DATASOURCE_PASSWORD
          valueFrom:
            secretKeyRef:
              name: order-service-secret
              key: db-password
```

Environment variables work well for simple, non-sensitive overrides because Spring Boot maps names like `ORDER_TIMEOUT_MS` automatically. However, they come with two important caveats:

- **Startup-only reads:** Kubernetes injects environment variables only when the container starts. If you edit `order-service-config` later, running Pods keep their old values until they are restarted.
- **Leak risk for secrets:** Process environment variables can accidentally show up in crash dumps, debug endpoints, startup logs, or child processes. For sensitive credentials, mounted files are usually a safer default.

## Way 2: Mounted files (volumes and Spring Boot `configtree`)

Instead of environment variables, you can mount a ConfigMap or Secret as a read-only directory inside the container. Each key becomes a filename, and its value becomes the file's contents:

```yaml
spec:
  containers:
    - name: order-service
      image: ghcr.io/shop/order-service:1.3.0
      env:
        - name: SPRING_CONFIG_IMPORT
          value: "optional:file:/etc/config/application.yaml,optional:configtree:/etc/secrets/db/"
      volumeMounts:
        - name: app-config
          mountPath: /etc/config
          readOnly: true
        - name: db-secret
          mountPath: /etc/secrets/db
          readOnly: true
  volumes:
    - name: app-config
      configMap:
        name: order-service-config
        items:
          - key: application.yaml
            path: application.yaml
    - name: db-secret
      secret:
        secretName: order-service-secret
```

Notice how cleanly this pairs with Spring Boot. Pointing `spring.config.import` at `configtree:/etc/secrets/db/` tells Spring Boot to read every file in that folder as a property—so `/etc/secrets/db/db-password` becomes the `db-password` property without writing custom file-parsing code. Secret volumes are backed by an in-memory filesystem (`tmpfs`), so credentials stay off the node's disk and out of the process environment block.

Unlike environment variables, Kubernetes automatically refreshes mounted ConfigMap and Secret files after a short kubelet sync delay—with two catches. First, **if you mount a single key using `subPath`, Kubernetes will never update that file** until the Pod restarts. Second, even when the file on disk updates, most backend apps read configuration once at startup and still need either a reload mechanism or a clean restart to apply the change.

```mermaid
flowchart TD
  CM["ConfigMap / Secret<br/>updated in cluster"]
  CM --> ENV["env / envFrom<br/>read at startup only<br/>(stale until Pod restarts)"]
  CM --> VOL["Mounted volume files<br/>kubelet refreshes on disk<br/>(unless subPath is used)"]
  VOL --> APP["App still needs reload<br/>or restart to apply"]
```

## Updating configuration cleanly without drift

Editing a live ConfigMap in place looks convenient, but it creates silent drift: existing Pods using environment variables keep yesterday's values, while newly scheduled Pods pick up today's.

In real clusters, backend teams avoid drift with two habits:

- **Mark objects `immutable: true`:** Once a ConfigMap or Secret is marked immutable, Kubernetes rejects in-place edits and stops watching it for changes, which protects you from accidental outages and lowers API server load.
- **Roll the Deployment on every config change:** Instead of editing `order-service-config`, create a new versioned object (such as `order-service-config-v2`) and point the [Deployment](/k8s/deployments-replicasets-rolling-updates-and-rollback/) at it. Because the Pod template changes, Kubernetes performs a controlled rolling update—and if the new config breaks startup, you can roll back cleanly. (Tools like Kustomize's `configMapGenerator` and Helm automate this name-hashing pattern; we will cover them later in the series.) If you do edit a mutable ConfigMap in development, run `kubectl rollout restart deployment/order-service` so every Pod restarts with the same settings.

Walk through how an in-place ConfigMap edit causes silent drift between replicas, then run **With fix** to see an immutable versioned rollout:

```stepwalk
k8s-config-drift
```

## Recap

- **ConfigMaps** hold non-sensitive configuration and **Secrets** hold credentials, keeping environment-specific settings out of your container image so one image runs everywhere.
- **Base64 in a Secret is encoding, not encryption**—never commit raw Secret manifests to Git, and rely on a dedicated secrets-management workflow in production.
- **Environment variables** (`env` / `envFrom`) are read only at container startup and can leak secrets into logs or crash dumps.
- **Mounted volumes** are safer for Secrets, integrate directly with Spring Boot's `configtree:` import, and sync automatically unless you use `subPath`—though most apps still need a reload or restart.
- Set `immutable: true` and roll your Deployment (via versioned/hashed names or `kubectl rollout restart`) so running Pods never drift out of sync with your latest configuration.

## Sources

Official documentation and well-known tutorials read while writing this article. The wording here is our own.

- [Kubernetes documentation: ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/)
- [Kubernetes documentation: Secrets](https://kubernetes.io/docs/concepts/configuration/secret/)
- [Kubernetes documentation: Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Spring Boot reference: Externalized Configuration](https://docs.spring.io/spring-boot/reference/features/external-config.html)
- [Civo: Kubernetes ConfigMaps explained: Create, mount and use them](https://www.civo.com/academy/kubernetes-configuration-and-security/configmaps)
- [Spacelift: Kubernetes ConfigMap – What It Is, How to Use & Examples](https://spacelift.io/blog/kubernetes-configmap)
- [KodeKloud: Secrets](https://notes.kodekloud.com/docs/Certified-Kubernetes-Administrator-CKA/Application-Lifecycle-Management/Secrets/page)
