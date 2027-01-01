---
title: 'Storage: PersistentVolumes, Claims, and StatefulSets'
description: How a PersistentVolumeClaim asks the cluster for durable storage, how a PersistentVolume binds to that claim, and why a database uses a StatefulSet instead of a Deployment.
summary: "A PersistentVolumeClaim is a request for storage. Kubernetes binds it to a PersistentVolume, often created on demand by a StorageClass. A Deployment is the wrong controller for a database that needs a stable identity and its own disk. A StatefulSet gives each Pod a stable name and its own claim."
pubDate: '2027-01-01T11:05:00Z'
section: k8s
topic: storage
tags: [storage, pvc, pv, statefulset, kubernetes]
draft: false
---

**Persistent storage** keeps data after a Pod is replaced. A container's own filesystem does not. When Kubernetes restarts `order-service`, the new container starts from the image again. That is fine for a stateless API. It is not fine for the shop database.

Three objects separate the request for storage from the disk that provides it: a **PersistentVolumeClaim (PVC)**, a **PersistentVolume (PV)**, and often a **StorageClass**.

## A claim asks; a volume provides

The application does not name a disk. It asks for a size and an access mode:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: orders-data
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
  storageClassName: standard
```

A **PersistentVolume** is the cluster's record of a real piece of storage. With dynamic provisioning, the StorageClass creates that volume when the claim appears. The claim and the volume then **bind** to each other.

`ReadWriteOnce` means the volume can be mounted read-write by a single node. That matches one database Pod on one node. It does not mean two Pods on different nodes can both write the same disk. Check the access modes your storage driver actually supports.

The Pod mounts the claim:

```yaml
spec:
  containers:
    - name: postgres
      image: postgres:18
      volumeMounts:
        - name: data
          mountPath: /var/lib/postgresql
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: orders-data
```

Use a version tag your environment actually runs. The mount path must match where that image stores its data.

## A Deployment does not keep identity

A Deployment treats Pods as interchangeable. If the database Pod dies, the replacement is a new Pod with a new name. A single shared claim can reattach, but a database cluster needs each member to keep its own disk and a stable network name.

A **StatefulSet** is the controller for that case. It gives each Pod a stable name, such as `orders-db-0`, and can create a claim per Pod from a volume claim template. If `orders-db-0` is rescheduled, it comes back as `orders-db-0` and reattaches the same claim.

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: orders-db
spec:
  serviceName: orders-db
  replicas: 1
  selector:
    matchLabels:
      app: orders-db
  template:
    metadata:
      labels:
        app: orders-db
    spec:
      containers:
        - name: postgres
          image: postgres:18
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 10Gi
```

`serviceName` names the headless Service that gives each Pod a stable DNS name. Other services should still talk to the database through a Service, not through a remembered Pod IP.

## Reclaim policy and deletion

Deleting a claim does not always delete the data. The volume's reclaim policy decides. `Delete` removes the volume when the claim is gone. `Retain` leaves the volume for an operator to recover or clean up. For a production database, know which policy your StorageClass uses before anyone deletes a claim.

A StatefulSet also does not delete its claims automatically when you scale down or delete the StatefulSet, unless you configure that behavior. That default protects data. It also means leftover claims continue to cost storage.

```mermaid
flowchart TD
  Pod["StatefulSet Pod orders-db-0"] --> Claim["PVC for that Pod"]
  Claim --> Vol["PersistentVolume"]
  Vol --> Disk["Disk from the StorageClass"]
  Pod -.->|"rescheduled"| Same["Same name, same claim"]
```

## Recap

- A **PVC** requests storage. A **PV** is the volume that binds to it. A **StorageClass** can create the volume on demand.
- `ReadWriteOnce` is the usual mode for one database Pod.
- Use a **Deployment** for stateless `order-service`. Use a **StatefulSet** when each Pod needs a stable name and its own disk.
- Check the reclaim policy before deleting claims. Retained volumes can outlive the claim.
- Talk to the database through a Service and stable DNS, not a Pod IP.

## Sources

- Kubernetes Documentation: [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- Kubernetes Documentation: [Storage Classes](https://kubernetes.io/docs/concepts/storage/storage-classes/)
- Kubernetes Documentation: [StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/)
