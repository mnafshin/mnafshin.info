---
title: 'Jobs and CronJobs'
description: How a Job runs a task until it finishes, how completions and parallelism control batch work, and how a CronJob starts a Job on a schedule without overlapping runs.
summary: "A Job runs Pods until a task completes successfully, then stops. A CronJob creates Jobs on a schedule. Set a restart policy that matches a batch task, limit history and deadlines, and make the task safe to run twice because a retry can repeat work."
pubDate: '2027-01-01T11:10:00Z'
section: k8s
topic: jobs
tags: [jobs, cronjobs, batch, kubernetes]
draft: false
---

A **Job** runs one or more Pods until a task finishes successfully. A Deployment keeps Pods running because a web service should stay up. A Job stops when the work is done. A **CronJob** creates Jobs on a schedule, such as a nightly report.

The shop needs both kinds of work. `order-service` stays up. A nightly job can expire unpaid orders.

## A Job is finished work, not a service

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: expire-unpaid-orders
spec:
  backoffLimit: 3
  template:
    spec:
      restartPolicy: OnFailure
      containers:
        - name: expire
          image: registry.example.com/shop/order-jobs:1.4.0
          args: ["expire-unpaid"]
```

The Pod template for a Job must use `restartPolicy` `OnFailure` or `Never`. `Always`, the Deployment default, is rejected because a Job is not meant to run forever.

If the container fails, the Job starts another Pod, up to `backoffLimit`. After that the Job is marked failed. A successful completion finishes the Job. The finished Pod can remain so you can read its logs.

## Completions and parallelism

By default a Job needs one successful Pod. Batch work can ask for more:

- `completions` is how many successful Pods the Job needs.
- `parallelism` is how many Pods may run at once.

A queue worker that processes items can use several parallel Pods, each taking work safely. If two Pods can pick the same order, the task needs a database claim, such as `FOR UPDATE SKIP LOCKED` from the database series. Kubernetes will not make the task idempotent for you.

`activeDeadlineSeconds` stops a Job that runs too long. Use it for work that should never last all night.

## A CronJob starts Jobs on a schedule

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: expire-unpaid-orders
spec:
  schedule: "15 2 * * *"
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: expire
              image: registry.example.com/shop/order-jobs:1.4.0
              args: ["expire-unpaid"]
```

The schedule uses cron format, in the kube-controller-manager's timezone unless you set `spec.timeZone`. `concurrencyPolicy: Forbid` skips a new run if the previous Job is still running. `Replace` stops the previous run. `Allow` lets them overlap. For a job that updates orders, `Forbid` is the safer default.

History limits keep old Jobs from piling up. Failed Jobs are worth keeping briefly so you can read logs, then they should be cleaned up.

## Make the task safe to repeat

A Job retry runs the container again. A CronJob can also start a run that overlaps a slow previous run if you allow concurrency. The task should tolerate being run twice: expire only orders that are still unpaid, and record what it did. That is the same idempotency idea as a retried HTTP write.

```mermaid
flowchart TD
  Cron["CronJob schedule"] --> Job["Create a Job"]
  Job --> Pod["Run Pod"]
  Pod -->|success| Done["Job complete"]
  Pod -->|failure| Retry{"Under backoffLimit?"}
  Retry -->|yes| Pod
  Retry -->|no| Failed["Job failed"]
```

## Recap

- A **Job** runs Pods until the task succeeds, then stops.
- Use `restartPolicy` `OnFailure` or `Never`, and set `backoffLimit`.
- `completions` and `parallelism` control batch size. The task itself must handle duplicate work.
- A **CronJob** creates Jobs on a schedule. `Forbid` prevents overlapping runs.
- Keep a short Job history, and make scheduled work safe to retry.

## Sources

- Kubernetes Documentation: [Jobs](https://kubernetes.io/docs/concepts/workloads/controllers/job/)
- Kubernetes Documentation: [CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/)
- Kubernetes Documentation: [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
