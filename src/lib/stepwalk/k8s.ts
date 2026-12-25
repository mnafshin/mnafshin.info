import type { Scenario } from './types';

export const k8sScenarios: Record<string, Scenario> = {
  'k8s-apply': {
    id: 'k8s-apply',
    title: 'Tracing kubectl apply for order-service',
    where: 'Control plane -> Worker node',
    paths: [
      {
        id: 'apply',
        label: 'kubectl apply',
        captions: [
          'kubectl apply sends the Deployment YAML to kube-apiserver, which validates it and writes desired state (3 replicas) to etcd.',
          'The Deployment and ReplicaSet controllers watch the API server, see 0 of 3 Pods exist, and create 3 Pending Pod objects.',
          'kube-scheduler watches for unscheduled Pods, picks nodes with enough CPU and memory, and binds each Pod to a worker node.',
          'On each chosen node, kubelet instructs the container runtime to pull order-service and start the containers.',
          'Once the Pods become Ready, kube-proxy updates node routing rules so Service traffic reaches the new Pods.',
        ],
        lanes: [
          {
            title: 'Control plane (decides)',
            layout: 'row',
            chips: [
              {
                label: 'API server + etcd',
                sub: 'front door & store',
                states: [
                  'validated & saved (replicas: 3)',
                  'stores 3 Pending Pods',
                  'records node bindings',
                  'receives Pod Running status',
                  'publishes Ready endpoints',
                ],
                tones: ['info', 'info', 'info', 'ok', 'ok'],
              },
              {
                label: 'Controllers + Scheduler',
                sub: 'reconcile & place',
                states: [
                  'watching API server',
                  'created 3 Pending Pods',
                  'bound Pods to worker nodes',
                  'desired = 3, waiting for Ready',
                  'reconciled (3 / 3 Ready)',
                ],
                tones: ['idle', 'info', 'info', 'warn', 'ok'],
              },
            ],
          },
          {
            title: 'Worker node (runs)',
            layout: 'row',
            chips: [
              {
                label: 'kubelet + runtime',
                sub: 'containerd / CRI-O',
                states: [
                  'idle',
                  'idle',
                  'sees Pods bound to this node',
                  'pulled image & started containers',
                  'order-service Pods Ready',
                ],
                tones: ['idle', 'idle', 'info', 'info', 'ok'],
              },
              {
                label: 'kube-proxy',
                sub: 'Service routing',
                states: [
                  'no endpoints yet',
                  'no endpoints yet',
                  'waiting for Ready Pods',
                  'waiting for readiness probe',
                  'routes Service traffic to Pods',
                ],
                tones: ['idle', 'idle', 'idle', 'warn', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Desired state matched: 3 Ready order-service Pods are now serving traffic.', tone: 'ok' },
        ],
      },
    ],
  },

  'k8s-pod-lifecycle': {
    id: 'k8s-pod-lifecycle',
    title: 'Pod lifecycle from Pending to replacement',
    where: 'Ephemeral Pod -> New Pod',
    paths: [
      {
        id: 'lifecycle',
        label: 'Pod lifecycle',
        captions: [
          'Pod A is created and enters Pending while the scheduler chooses a node and kubelet pulls container images.',
          'The init container (wait-for-db) runs first and exits 0 before the main app container is allowed to start.',
          'order-service starts, passes checks, and Pod A moves to Running with its own Pod IP (10.244.1.14).',
          'An unhandled crash makes order-service exit repeatedly; kubelet restarts the container in place with backoff (CrashLoopBackOff).',
          'When Pod A is deleted or its node fails, Kubernetes does not resurrect it—the controller creates Pod B with a brand-new IP (10.244.2.31).',
        ],
        lanes: [
          {
            title: 'Pod A (10.244.1.14)',
            layout: 'row',
            chips: [
              {
                label: 'Init: wait-for-db',
                sub: 'runs to completion',
                states: ['waiting for image', 'running (exit 0)', 'completed', 'completed', 'gone with Pod A'],
                tones: ['warn', 'info', 'ok', 'idle', 'idle'],
              },
              {
                label: 'App: order-service',
                sub: 'port 8080',
                states: ['waiting for init', 'waiting for init', 'Running', 'CrashLoopBackOff', 'Pod A terminated'],
                tones: ['idle', 'idle', 'ok', 'bad', 'bad'],
              },
            ],
          },
          {
            title: 'Controller replacement',
            chips: [
              {
                label: 'Pod B',
                sub: '10.244.2.31 (new IP)',
                states: [
                  'not needed',
                  'not needed',
                  'not needed',
                  'kubelet restarting in place',
                  'created fresh -> Running',
                ],
                tones: ['idle', 'idle', 'idle', 'warn', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Container restarts keep the same Pod and IP, with exponential backoff.', tone: 'warn' },
          { text: 'Pods are mortal: replacement Pod B gets a new name, new IP, and fresh emptyDir.', tone: 'ok' },
        ],
      },
    ],
  },

  'k8s-rolling-update': {
    id: 'k8s-rolling-update',
    title: 'Rolling update (1.2.0 -> 1.3.0) and rollback',
    where: 'maxSurge: 1 · maxUnavailable: 0',
    paths: [
      {
        id: 'rollout',
        label: 'Rollout & rollback',
        captions: [
          'Steady state: the old ReplicaSet runs 3 Ready Pods on order-service:1.2.0.',
          'You update the image to 1.3.0. With maxSurge: 1, Kubernetes creates 1 new Pod first (4 Pods total while 3 old Pods keep serving).',
          'Once the new 1.3.0 Pod passes its readiness probe, Kubernetes terminates 1 old 1.2.0 Pod so at least 3 Pods stay Ready.',
          'The surge-and-drain cycle repeats until 3 Ready Pods run 1.3.0 and the old ReplicaSet sits at 0 (kept in revision history).',
          'If 1.3.0 has a bug, kubectl rollout undo scales the kept 1.2.0 ReplicaSet back up to 3 and drains 1.3.0 to 0.',
        ],
        lanes: [
          {
            title: 'ReplicaSets owned by Deployment',
            layout: 'row',
            chips: [
              {
                label: 'Old ReplicaSet',
                sub: 'order-service:1.2.0',
                states: ['3 / 3 Ready', '3 / 3 Ready', '2 / 2 Ready (1 terminated)', '0 (kept for rollback)', '3 / 3 Ready (restored)'],
                tones: ['ok', 'ok', 'info', 'idle', 'ok'],
              },
              {
                label: 'New ReplicaSet',
                sub: 'order-service:1.3.0',
                states: ['not created yet', '1 starting (surge +1)', '1 / 1 Ready', '3 / 3 Ready', '0 (rolled back)'],
                tones: ['idle', 'warn', 'ok', 'ok', 'idle'],
              },
            ],
          },
          {
            title: 'Service traffic',
            chips: [
              {
                label: 'Ready endpoints',
                sub: 'zero downtime',
                states: [
                  '3 Ready (all 1.2.0)',
                  '3 Ready (1.3.0 warming up)',
                  '3 Ready (2x 1.2.0 + 1x 1.3.0)',
                  '3 Ready (all 1.3.0)',
                  '3 Ready (back on 1.2.0)',
                ],
                tones: ['ok', 'ok', 'info', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Rollout complete with zero downtime; old ReplicaSet stays at 0 for fast rollback.', tone: 'ok' },
          { text: 'kubectl rollout undo reverts the Pod template—remember to keep DB migrations backward-compatible.', tone: 'info' },
        ],
      },
    ],
  },

  'k8s-grpc-l4': {
    id: 'k8s-grpc-l4',
    title: 'Long-lived gRPC connection on ClusterIP',
    where: 'checkout-service -> order-service',
    fix: 'Use Layer 7 (per-request) load balancing—through a Gateway API or Ingress proxy, client-side balancing, or an L7 proxy like Envoy—so each RPC is routed across all Ready Pods instead of pinned to one TCP socket.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix (L4 ClusterIP)',
        captions: [
          'checkout-service opens one long-lived TCP/HTTP2 connection to order-service via ClusterIP.',
          'kube-proxy load-balances at Layer 4: it picks Pod A once when the TCP socket opens, and multiplexes all RPCs onto Pod A.',
          'Traffic spikes and you scale order-service up. Pod B becomes Ready and joins the EndpointSlice.',
          'Because the existing TCP socket never closed, 100% of gRPC requests still hit Pod A while Pod B sits completely idle.',
        ],
        lanes: [
          {
            title: 'Caller & Service',
            layout: 'row',
            chips: [
              {
                label: 'checkout-service',
                sub: '1 gRPC channel',
                states: ['opens TCP socket', 'sending 500 RPC/s', 'sending 1,000 RPC/s', 'still on same socket'],
                tones: ['info', 'info', 'warn', 'warn'],
              },
              {
                label: 'kube-proxy (L4)',
                sub: 'per-connection routing',
                states: ['picks Pod A', 'pinned to Pod A', 'sees Pod A + Pod B', 'cannot split open socket'],
                tones: ['info', 'warn', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'order-service Pods',
            layout: 'row',
            chips: [
              {
                label: 'Pod A',
                sub: '10.244.1.14',
                states: ['connection opened', '100% of RPCs', 'overloaded (100%)', 'overloaded (100%)'],
                tones: ['ok', 'warn', 'bad', 'bad'],
              },
              {
                label: 'Pod B (new)',
                sub: '10.244.2.31',
                states: ['not created yet', 'not created yet', 'Ready in EndpointSlice', '0% of RPCs (idle)'],
                tones: ['idle', 'idle', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Scaling replicas did not relieve Pod A: L4 ClusterIP only balances new TCP connections.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (L7 per-request)',
        captions: [
          'checkout-service sends gRPC calls through an L7 proxy (Gateway API / Envoy) or an L7 client-side balancer.',
          'The L7 balancer understands HTTP/2 streams and routes each individual RPC rather than pinning one TCP socket.',
          'Traffic spikes and you scale order-service up. Pod B becomes Ready and enters the L7 backend pool.',
          'New RPCs immediately spread 50/50 across Pod A and Pod B with no dropped client connections.',
        ],
        lanes: [
          {
            title: 'Caller & L7 balancer',
            layout: 'row',
            chips: [
              {
                label: 'checkout-service',
                sub: '1 gRPC channel',
                states: ['sends RPCs to L7', 'sending 500 RPC/s', 'sending 1,000 RPC/s', 'healthy latency'],
                tones: ['info', 'info', 'info', 'ok'],
              },
              {
                label: 'L7 proxy / Gateway',
                sub: 'per-RPC routing',
                states: ['parses HTTP/2 streams', 'routes to Pod A', 'adds Pod B to pool', 'balances every RPC'],
                tones: ['info', 'ok', 'info', 'ok'],
              },
            ],
          },
          {
            title: 'order-service Pods',
            layout: 'row',
            chips: [
              {
                label: 'Pod A',
                sub: '10.244.1.14',
                states: ['Ready', '100% (sole replica)', '50% of RPCs', '50% of RPCs'],
                tones: ['ok', 'ok', 'ok', 'ok'],
              },
              {
                label: 'Pod B (new)',
                sub: '10.244.2.31',
                states: ['not created yet', 'not created yet', 'Ready -> joins pool', '50% of RPCs'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'L7 load balancing distributes individual RPCs across both Pods as soon as Pod B is Ready.', tone: 'ok' },
        ],
      },
    ],
  },

  'k8s-config-drift': {
    id: 'k8s-config-drift',
    title: 'In-place ConfigMap edit vs. versioned rollout',
    where: 'order-service env vars',
    fix: 'Mark ConfigMaps immutable: true and create a new versioned object (order-service-config-v2) in the Deployment spec. Changing the Pod template triggers a rolling update so every replica runs the exact same config.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix (in-place edit)',
        captions: [
          'Pod 1 starts and reads MAX_ITEMS=20 from order-service-config into its environment variables.',
          'Someone edits order-service-config in place, changing MAX_ITEMS from 20 to 50.',
          'Environment variables are injected only at container start, so Pod 1 keeps running with MAX_ITEMS=20.',
          'Later, Pod 2 starts (scale-up or crash restart) and gets MAX_ITEMS=50—two replicas now behave differently.',
        ],
        lanes: [
          {
            title: 'ConfigMap',
            chips: [
              {
                label: 'order-service-config',
                sub: 'mutable',
                states: ['MAX_ITEMS=20', 'edited in place -> MAX_ITEMS=50', 'MAX_ITEMS=50', 'MAX_ITEMS=50'],
                tones: ['ok', 'warn', 'warn', 'warn'],
              },
            ],
          },
          {
            title: 'order-service Pods (envFrom)',
            layout: 'row',
            chips: [
              {
                label: 'Pod 1 (existing)',
                sub: 'started earlier',
                states: ['MAX_ITEMS=20', 'MAX_ITEMS=20 (unchanged)', 'MAX_ITEMS=20 (stale)', 'MAX_ITEMS=20 (stale)'],
                tones: ['ok', 'warn', 'bad', 'bad'],
              },
              {
                label: 'Pod 2 (new)',
                sub: 'started after edit',
                states: ['not created yet', 'not created yet', 'not created yet', 'MAX_ITEMS=50 (different!)'],
                tones: ['idle', 'idle', 'idle', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Silent config drift: Pod 1 rejects 30-item orders while Pod 2 accepts them.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (immutable v2 + rollout)',
        captions: [
          'order-service-config-v1 is marked immutable: true with MAX_ITEMS=20; Pod 1 runs on v1.',
          'You create order-service-config-v2 (MAX_ITEMS=50) and point the Deployment at v2.',
          'Because the Pod template changed, Kubernetes starts Pod 2 with v2 (MAX_ITEMS=50) and waits for readiness.',
          'Once Pod 2 is Ready, Pod 1 is terminated cleanly—every replica runs MAX_ITEMS=50 with easy rollback to v1.',
        ],
        lanes: [
          {
            title: 'Immutable ConfigMaps',
            layout: 'row',
            chips: [
              {
                label: 'order-service-config-v1',
                sub: 'immutable: true',
                states: ['MAX_ITEMS=20 (active)', 'MAX_ITEMS=20 (kept for rollback)', 'MAX_ITEMS=20', 'MAX_ITEMS=20 (unused)'],
                tones: ['ok', 'info', 'idle', 'idle'],
              },
              {
                label: 'order-service-config-v2',
                sub: 'immutable: true',
                states: ['not created yet', 'created -> MAX_ITEMS=50', 'MAX_ITEMS=50 (active)', 'MAX_ITEMS=50 (active)'],
                tones: ['idle', 'info', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'order-service Pods',
            layout: 'row',
            chips: [
              {
                label: 'Pod 1 (v1)',
                sub: 'old template',
                states: ['MAX_ITEMS=20', 'MAX_ITEMS=20 (serving)', 'draining', 'terminated'],
                tones: ['ok', 'ok', 'warn', 'idle'],
              },
              {
                label: 'Pod 2 (v2)',
                sub: 'new template',
                states: ['not created yet', 'rollout triggered', 'Ready (MAX_ITEMS=50)', 'serving (MAX_ITEMS=50)'],
                tones: ['idle', 'info', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Zero drift: every live Pod runs v2, and kubectl rollout undo cleanly reverts to v1.', tone: 'ok' },
        ],
      },
    ],
  },

  'k8s-graceful-shutdown': {
    id: 'k8s-graceful-shutdown',
    title: 'Pod termination race vs. preStop + graceful drain',
    where: 'Terminating Pod',
    fix: 'Add a short preStop sleep (5-10s), turn on Spring Boot server.shutdown=graceful, and set terminationGracePeriodSeconds higher than preStop + drain timeout (e.g. 35s) so routing updates finish before the socket closes.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix (no preStop)',
        captions: [
          'A rollout marks the Pod Terminating. The control plane starts removing its IP from EndpointSlices asynchronously.',
          'In parallel on the node, kubelet sends SIGTERM immediately. order-service closes port 8080 right away.',
          'Another node whose kube-proxy rules are still propagating routes a fresh HTTP request to the Pod IP.',
          'Port 8080 is already closed, so checkout-service gets Connection refused / 502 Bad Gateway.',
        ],
        lanes: [
          {
            title: 'Network routing (async)',
            chips: [
              {
                label: 'EndpointSlice + kube-proxy',
                sub: 'propagation takes 1-3s',
                states: [
                  'marking Pod terminating',
                  'rules still updating on nodes',
                  'stale rule routes new request',
                  'Pod finally removed',
                ],
                tones: ['warn', 'warn', 'bad', 'idle'],
              },
            ],
          },
          {
            title: 'order-service Pod & Caller',
            layout: 'row',
            chips: [
              {
                label: 'order-service',
                sub: 'port 8080',
                states: ['Terminating', 'SIGTERM -> socket closed!', 'port 8080 closed', 'exited'],
                tones: ['warn', 'bad', 'bad', 'idle'],
              },
              {
                label: 'checkout-service',
                sub: 'HTTP caller',
                states: ['sending orders', 'request in flight', 'hits closed socket', '502 Bad Gateway'],
                tones: ['info', 'info', 'bad', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Termination race: SIGTERM beat kube-proxy, dropping live traffic during a normal deploy.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (preStop + graceful drain)',
        captions: [
          'Pod enters Terminating. Control plane removes it from EndpointSlices while kubelet starts preStop (sleep 5).',
          'During the 5s preStop window, order-service stays open and serves any straggler requests while kube-proxy finishes updating.',
          'preStop ends and kubelet sends SIGTERM. Spring Boot stops accepting new connections and finishes in-flight requests.',
          'Drain finishes well before terminationGracePeriodSeconds (35s) and the container exits cleanly with zero 502s.',
        ],
        lanes: [
          {
            title: 'Network routing (async)',
            chips: [
              {
                label: 'EndpointSlice + kube-proxy',
                sub: 'propagation takes 1-3s',
                states: [
                  'marking Pod terminating',
                  'all nodes updated (no new traffic)',
                  'traffic routed to other Pods',
                  'traffic routed to other Pods',
                ],
                tones: ['info', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'order-service Pod & Caller',
            layout: 'row',
            chips: [
              {
                label: 'order-service',
                sub: 'preStop 5s · grace 35s',
                states: ['preStop: sleep 5 (still open)', 'serves last straggler', 'SIGTERM -> draining in-flight', 'exited cleanly (0)'],
                tones: ['info', 'ok', 'info', 'ok'],
              },
              {
                label: 'checkout-service',
                sub: 'HTTP caller',
                states: ['sending orders', '200 OK', '200 OK (drained)', '0 dropped requests'],
                tones: ['info', 'ok', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Zero dropped requests: preStop gave kube-proxy time to converge, then Spring Boot drained cleanly.', tone: 'ok' },
        ],
      },
    ],
  },
};
