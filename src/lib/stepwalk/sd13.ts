import type { Scenario } from './types';

export const sd13Scenarios: Record<string, Scenario> = {
  'sd13-circuit-breaker': {
    id: 'sd13-circuit-breaker',
    title: 'Circuit breakers: fail fast when a peer is down',
    where: 'Outbound calls to Risk',
    fix: 'Put a circuit breaker in front of Risk: when errors pass the threshold it opens and fails fast without touching Risk, then after a cool-down it sends a few half-open probes. Passing probes close it; failing probes open it again, so Risk gets room to heal.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix (keep retrying)',
        captions: [
          'Risk starts failing half its calls. Order Intake has no circuit breaker.',
          'Every order keeps calling Risk, and retries add even more calls.',
          'Worker threads stay busy waiting on Risk, and the extra traffic keeps Risk from healing.',
          'Order Intake runs out of free threads and stalls, even for calls that do not need Risk.',
        ],
        lanes: [
          {
            title: 'Order Intake · calls to Risk',
            chips: [
              {
                states: ['calls forwarded', 'calls + retries forwarded', 'threads waiting on Risk', 'no free threads left'],
                tones: ['info', 'warn', 'bad', 'bad'],
              },
            ],
          },
          {
            title: 'Risk service',
            chips: [
              {
                states: ['failing half its calls', 'still failing', 'still failing, no room to heal', 'still failing'],
                tones: ['bad', 'bad', 'bad', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Retrying every order wastes threads and keeps Risk from healing.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (circuit breaker)',
        captions: [
          'Closed: calls from Order Intake flow to Risk as usual while the breaker tracks errors in a sliding window.',
          'Errors pass the threshold (50% over 20 calls). The breaker trips to Open.',
          'Open: new calls fail fast in under a millisecond without touching Risk, returning a clear error or a safe fallback.',
          'After the cool-down, Half-Open sends a few test calls. These probes fail, so the breaker opens again.',
          'After another cool-down, Half-Open probes pass. The breaker closes, and traffic to Risk flows again.',
        ],
        lanes: [
          {
            title: 'Circuit breaker · state',
            chips: [
              {
                states: ['Closed', 'Open (tripped)', 'Open', 'Half-Open → Open (probe failed)', 'Half-Open → Closed (probes passed)'],
                tones: ['ok', 'bad', 'bad', 'warn', 'ok'],
              },
            ],
          },
          {
            title: 'Order Intake · calls to Risk',
            chips: [
              {
                states: ['calls forwarded', 'many calls failing', 'fail fast, Risk not called', 'a few probe calls sent', 'probe calls forwarded'],
                tones: ['info', 'bad', 'warn', 'info', 'info'],
              },
            ],
          },
          {
            title: 'Risk service',
            chips: [
              {
                states: ['healthy', 'failing half its calls', 'no traffic: room to heal', 'still failing', 'recovered'],
                tones: ['ok', 'bad', 'warn', 'bad', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Fail fast: threads are not wasted waiting on a sick peer.', tone: 'warn' },
          { text: '', tone: 'idle' },
          { text: 'Closed → Open → Half-Open → Open → Half-Open → Closed.', tone: 'ok' },
        ],
      },
    ],
  },

  'sd13-retry-storm': {
    id: 'sd13-retry-storm',
    title: 'Bounded retries, jitter, and retry budgets',
    where: 'Synchronous retries',
    fix: 'Retry only safe or idempotent calls, at one layer only (usually near the edge), with one or two retries, backoff, and jitter. Add a retry budget of about 10% of traffic per client; once it runs out, stop retrying and fail fast.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'One order request from Order Intake calls Risk, and Risk fails.',
          'Each of the three layers retries three times.',
          'The retries multiply across layers: one failed request becomes up to 27 calls.',
          'The 27 calls slam the already overloaded Risk service: a retry storm.',
        ],
        lanes: [
          {
            title: 'Call layers',
            layout: 'row',
            chips: [
              {
                label: 'Layer 1 · edge',
                states: ['1 call', 'retries ×3', '×3', '×3'],
                tones: ['info', 'warn', 'warn', 'bad'],
              },
              {
                label: 'Layer 2 · service',
                states: ['1 call', 'retries ×3', '×3 ×3', '×9'],
                tones: ['info', 'warn', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'Layer 3 · client to Risk',
            chips: [
              {
                states: ['1 call fails', 'retries ×3', '×3 ×3 ×3', 'up to 27 calls'],
                tones: ['bad', 'warn', 'bad', 'bad'],
              },
            ],
          },
          {
            title: 'Risk service',
            chips: [
              {
                label: 'calls received for 1 request',
                states: ['1 (failed)', 'growing', 'multiplying', 'up to 27 — overloaded'],
                tones: ['warn', 'warn', 'bad', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Retry storm: retries turned a dip into an outage.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (one layer + jitter + budget)',
        captions: [
          'One order request calls Risk, and Risk fails.',
          'Only one layer, near the edge, retries, and only because the call is safe or sends an Idempotency-Key.',
          'It allows one or two retries with backoff and jitter, so stalled callers do not wake up at the same instant.',
          'Retries stay within the 10% retry budget. If the budget runs out, retries stop and the call fails fast.',
        ],
        lanes: [
          {
            title: 'Call layers',
            layout: 'row',
            chips: [
              {
                label: 'Layer 1 · edge',
                states: ['1 call', 'only layer that retries', '1–2 retries, jittered', 'within budget'],
                tones: ['info', 'ok', 'ok', 'ok'],
              },
              {
                label: 'Layers 2 and 3',
                states: ['forward call', 'no retries here', 'no retries here', 'no retries here'],
                tones: ['info', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Retry budget · per client',
            chips: [
              {
                states: ['available', 'available', 'retries counted', '≤ 10% of traffic'],
                tones: ['ok', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Risk service',
            chips: [
              {
                label: 'calls received for 1 request',
                states: ['1 (failed)', '1 retry', 'at most 3 calls, spread by jitter', 'bounded, no storm'],
                tones: ['warn', 'warn', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Bounded retries: Risk gets at most a few extra calls instead of 27.', tone: 'ok' },
        ],
      },
    ],
  },
};
