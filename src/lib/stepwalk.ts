import type { HastPluginEntry } from 'satteri';

import type { Chip, Lane, Path, Scenario, Slot, Tone } from './stepwalk/types';
import { sd04Scenarios } from './stepwalk/sd04';
import { sd07Scenarios } from './stepwalk/sd07';
import { sd12Scenarios } from './stepwalk/sd12';
import { sd05Scenarios } from './stepwalk/sd05';
import { sd08Scenarios } from './stepwalk/sd08';
import { sd10Scenarios } from './stepwalk/sd10';
import { sd11Scenarios } from './stepwalk/sd11';
import { sd13Scenarios } from './stepwalk/sd13';
import { k8sScenarios } from './stepwalk/k8s';

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  children?: HastNode[];
  properties?: Record<string, unknown>;
};


const A = 'OrderAccepted';
const F = 'OrderFilled';

export const scenarios: Record<string, Scenario> = {
  ...sd04Scenarios,
  ...sd07Scenarios,
  ...sd12Scenarios,
  ...sd05Scenarios,
  ...sd08Scenarios,
  ...sd10Scenarios,
  ...sd11Scenarios,
  ...sd13Scenarios,
  ...k8sScenarios,
  producer: {
    id: 'producer',
    title: 'Producer retries overtaking newer batches',
    where: 'Before the log',
    fix: 'Turn on the idempotent producer (enable.idempotence=true, now the default). It adds a per-partition sequence number to every batch, so the broker keeps retries in send order and rejects duplicates.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          `The producer sends Batch 1, ${A} for Order-42. A brief network error delays it, so it is still in flight.`,
          `Batch 2, ${F} for Order-42, goes out while Batch 1 is still waiting, and it succeeds: it is appended at offset 0.`,
          `The producer retries Batch 1. The retry succeeds, but ${A} is appended at offset 1, after ${F}.`,
          `Result: Partition 0 stores ${F} before ${A}. Order broke before the log. The fix is in the separate box below.`,
        ],
        lanes: [
          {
            title: 'Producer (Order Intake)',
            note: 'several batches in flight',
            layout: 'row',
            chips: [
              {
                label: 'Batch 1',
                sub: `${A} · Order-42`,
                states: ['sent, no ack yet', 'waiting for ack', 'retrying', 'appended late'],
                tones: ['info', 'warn', 'warn', 'bad'],
              },
              {
                label: 'Batch 2',
                sub: `${F} · Order-42`,
                states: ['not sent yet', 'sent, acked', 'done', 'done'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Network',
            chips: [
              {
                states: [
                  'Batch 1 hits a network error',
                  'Batch 2 passes; Batch 1 still delayed',
                  'Batch 1 retry passes',
                  'both batches delivered',
                ],
                tones: ['warn', 'warn', 'info', 'idle'],
              },
            ],
          },
          {
            title: 'Broker · Partition 0 log',
            note: 'append-only',
            slots: [
              { offset: '0', states: ['empty', F, F, F], tones: ['idle', 'ok', 'ok', 'bad'] },
              {
                offset: '1',
                states: ['empty', 'empty', `${A} (retry)`, `${A} (retry)`],
                tones: ['idle', 'idle', 'bad', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Order broke before the log: the retry of the older batch was appended last.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (enable.idempotence=true)',
        captions: [
          `With the idempotent producer, Batch 1 (${A}) is tagged seq=0 and sent. A brief network error delays it.`,
          `Batch 2 (${F}, seq=1) is sent while Batch 1 is still in flight. The broker expects seq=0, so it rejects seq=1 as out of order (OutOfOrderSequenceException) instead of appending it early.`,
          `The producer retries Batch 1 (seq=0). The broker accepts it and appends ${A} at offset 0.`,
          `The producer retries Batch 2 (seq=1). The broker accepts it and appends ${F} at offset 1. Partition 0 is [0: ${A}, 1: ${F}]: order preserved.`,
        ],
        lanes: [
          {
            title: 'Producer (Order Intake)',
            note: 'idempotent: sequence numbers',
            layout: 'row',
            chips: [
              {
                label: 'Batch 1 · seq=0',
                sub: `${A} · Order-42`,
                states: ['sent, no ack yet', 'waiting for ack', 'retrying', 'done'],
                tones: ['info', 'warn', 'warn', 'ok'],
              },
              {
                label: 'Batch 2 · seq=1',
                sub: `${F} · Order-42`,
                states: ['not sent yet', 'sent, rejected', 'waits for Batch 1', 'retried, acked'],
                tones: ['idle', 'bad', 'warn', 'ok'],
              },
            ],
          },
          {
            title: 'Broker · sequence check',
            chips: [
              {
                states: [
                  'expects seq=0 for the next batch',
                  'seq=1 arrived before seq=0: rejected',
                  'seq=0 accepted',
                  'seq=1 accepted',
                ],
                tones: ['idle', 'warn', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Broker · Partition 0 log',
            note: 'append-only',
            slots: [
              { offset: '0', states: ['empty', 'empty', A, A], tones: ['idle', 'idle', 'ok', 'ok'] },
              { offset: '1', states: ['empty', 'empty', 'empty', F], tones: ['idle', 'idle', 'idle', 'ok'] },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Order preserved: the broker refused to append Batch 2 before Batch 1.', tone: 'ok' },
        ],
      },
    ],
  },
  threads: {
    id: 'threads',
    title: 'Unordered thread pools inside the consumer',
    where: 'After the log',
    fix: 'Keep processing single-threaded per partition. If you need more concurrency inside one partition, shard records by orderId so every event for Order-42 still runs on one single-threaded worker queue.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          `Partition 0 is in perfect order: offset 0 is ${A}, offset 1 is ${F}.`,
          `The consumer hands ${A} to Thread A, which hits a slow database write, and ${F} to Thread B, which is fast.`,
          `Thread B finishes first and writes status = FILLED, before ${A} has been applied.`,
          `Thread A wakes up and writes status = ACCEPTED, overwriting FILLED. Order broke after the log.`,
        ],
        lanes: [
          {
            title: 'Broker · Partition 0 log',
            note: 'read in offset order',
            slots: [
              { offset: '0', states: [A, A, A, A], tones: ['ok', 'ok', 'ok', 'ok'] },
              { offset: '1', states: [F, F, F, F], tones: ['ok', 'ok', 'ok', 'ok'] },
            ],
          },
          {
            title: 'Consumer worker pool',
            layout: 'row',
            chips: [
              {
                label: 'Thread A',
                sub: A,
                states: ['idle', 'slow DB write…', 'still writing…', 'wakes up, writes ACCEPTED'],
                tones: ['idle', 'warn', 'warn', 'bad'],
              },
              {
                label: 'Thread B',
                sub: F,
                states: ['idle', 'running (fast)', 'finished first', 'done'],
                tones: ['idle', 'info', 'bad', 'idle'],
              },
            ],
          },
          {
            title: 'Database · Order-42',
            chips: [
              {
                label: 'status',
                states: ['(none yet)', '(none yet)', 'FILLED', 'ACCEPTED (overwrote FILLED)'],
                tones: ['idle', 'idle', 'warn', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Order broke after the log: the late ACCEPTED write replaced FILLED. The fix is in the separate box below.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (shard by orderId)',
        captions: [
          `Partition 0 is in order: ${A} (#42), ${F} (#42), then an event for Order-99.`,
          `The consumer shards by orderId: both Order-42 events go to Worker 1, a single-threaded lane. Order-99 goes to Worker 2 and runs in parallel.`,
          `Worker 1 handles Order-42 one event at a time: ${A} finishes its slow write first and sets status = ACCEPTED.`,
          `Only then does Worker 1 run ${F} and write status = FILLED. Order-42 ends as FILLED: order preserved.`,
        ],
        lanes: [
          {
            title: 'Broker · Partition 0 log',
            note: 'read in offset order',
            slots: [
              { offset: '0', states: [`${A} · #42`, `${A} · #42`, `${A} · #42`, `${A} · #42`], tones: ['ok', 'ok', 'ok', 'ok'] },
              { offset: '1', states: [`${F} · #42`, `${F} · #42`, `${F} · #42`, `${F} · #42`], tones: ['ok', 'ok', 'ok', 'ok'] },
              { offset: '2', states: [`${A} · #99`, `${A} · #99`, `${A} · #99`, `${A} · #99`], tones: ['ok', 'ok', 'ok', 'ok'] },
            ],
          },
          {
            title: 'Consumer · one single-threaded lane per orderId',
            layout: 'row',
            chips: [
              {
                label: 'Worker 1 · Order-42',
                states: ['idle', `${A}, then ${F} queued`, `${A}: slow write…`, `${A} done, now ${F}`],
                tones: ['idle', 'info', 'warn', 'ok'],
              },
              {
                label: 'Worker 2 · Order-99',
                states: ['idle', 'runs in parallel', 'done', 'done'],
                tones: ['idle', 'info', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Database · Order-42',
            chips: [
              {
                label: 'status',
                states: ['(none yet)', '(none yet)', 'ACCEPTED', 'FILLED'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Order preserved: events for one order never run at the same time.', tone: 'ok' },
        ],
      },
    ],
  },
  retry: {
    id: 'retry',
    title: 'Consumer retry trap: stale state vs. head-of-line blocking',
    where: 'After the log',
    fix: 'Keep the partition moving with a retry topic, and give each event a version. When a parked older event is replayed after a newer one, the consumer ignores it if its version is older than the stored version, so state never moves backwards. Retry topics, dead-letter queues, and safe replay are designed in SD08.',
    paths: [
      {
        id: 'pause',
        label: 'Stop and wait',
        captions: [
          `Partition 0 holds ${A} (#42) at offset 0, ${F} (#42) at offset 1, then an event for Order-99.`,
          `The consumer reads ${A}, and a short database timeout makes processing fail.`,
          'Stop and wait: the consumer pauses Partition 0 and retries offset 0 in place.',
          `${F} and the Order-99 event stay stuck behind offset 0. Order-42 stays in order, but this is head-of-line blocking.`,
        ],
        lanes: [
          {
            title: 'Broker · Partition 0 log',
            slots: [
              {
                offset: '0',
                states: [`${A} · #42`, `${A} · #42 — failed`, `${A} · #42 — retrying`, `${A} · #42 — retrying`],
                tones: ['ok', 'bad', 'warn', 'warn'],
              },
              {
                offset: '1',
                states: [`${F} · #42`, `${F} · #42`, `${F} · #42 — waiting`, `${F} · #42 — blocked`],
                tones: ['ok', 'ok', 'warn', 'warn'],
              },
              {
                offset: '2',
                states: [
                  `${A} · #99`,
                  `${A} · #99`,
                  `${A} · #99 — waiting`,
                  `${A} · #99 — blocked`,
                ],
                tones: ['ok', 'ok', 'warn', 'warn'],
              },
            ],
          },
          {
            title: 'Consumer',
            chips: [
              {
                states: [
                  'reading offset 0',
                  'database timeout on offset 0',
                  'partition paused, retrying offset 0',
                  'still retrying offset 0',
                ],
                tones: ['info', 'bad', 'warn', 'warn'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Head-of-line blocking: every other order on Partition 0 waits too.', tone: 'warn' },
        ],
      },
      {
        id: 'skip',
        label: 'Skip and retry later',
        captions: [
          `Same start: ${A} (#42) at offset 0, ${F} (#42) at offset 1, then an event for Order-99.`,
          `The consumer reads ${A}, and a short database timeout makes processing fail.`,
          `Skip and retry later: the consumer parks ${A} on a retry topic and advances the offset.`,
          `${F} runs next, against an order that does not exist yet. Order broke after the log.`,
        ],
        lanes: [
          {
            title: 'Broker · Partition 0 log',
            slots: [
              {
                offset: '0',
                states: [
                  `${A} · #42`,
                  `${A} · #42 — failed`,
                  `${A} · #42 — parked, offset advanced`,
                  `${A} · #42 — parked`,
                ],
                tones: ['ok', 'bad', 'warn', 'warn'],
              },
              {
                offset: '1',
                states: [`${F} · #42`, `${F} · #42`, `${F} · #42 — next`, `${F} · #42 — runs first`],
                tones: ['ok', 'ok', 'info', 'bad'],
              },
              {
                offset: '2',
                states: [`${A} · #99`, `${A} · #99`, `${A} · #99`, `${A} · #99 — keeps moving`],
                tones: ['ok', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Retry topic',
            chips: [
              {
                states: ['empty', 'empty', `${A} · #42 parked here`, `${A} · #42 waits for replay`],
                tones: ['idle', 'idle', 'warn', 'warn'],
              },
            ],
          },
          {
            title: 'Consumer',
            chips: [
              {
                states: ['reading offset 0', 'database timeout on offset 0', 'moved on to offset 1', `applies ${F} on stale state`],
                tones: ['info', 'bad', 'info', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Out of order: Order-99 is not blocked, but Order-42 is processed in the wrong order.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (skip + version check)',
        captions: [
          `Same start, but each event carries its order version: ${A} (#42) is v1 at offset 0, ${F} (#42) is v2 at offset 1.`,
          `The consumer reads ${A} (v1), and a short database timeout makes processing fail.`,
          `The consumer parks ${A} (v1) on the retry topic and advances, so Order-99 is not blocked. ${F} (v2) runs and stores status = FILLED with version 2.`,
          `Later the retry topic replays ${A} (v1). The version check sees v1 is older than the stored version 2 and ignores it. Status stays FILLED: no stale overwrite.`,
        ],
        lanes: [
          {
            title: 'Broker · Partition 0 log',
            slots: [
              {
                offset: '0',
                states: [`${A} · #42 · v1`, `${A} · #42 · v1 — failed`, `${A} · #42 · v1 — parked`, `${A} · #42 · v1 — parked`],
                tones: ['ok', 'bad', 'warn', 'warn'],
              },
              {
                offset: '1',
                states: [`${F} · #42 · v2`, `${F} · #42 · v2`, `${F} · #42 · v2 — runs`, `${F} · #42 · v2 — done`],
                tones: ['ok', 'ok', 'info', 'ok'],
              },
              {
                offset: '2',
                states: [`${A} · #99`, `${A} · #99`, `${A} · #99 — keeps moving`, `${A} · #99 — keeps moving`],
                tones: ['ok', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Retry topic',
            chips: [
              {
                states: ['empty', 'empty', `${A} · #42 · v1 parked here`, `${A} · #42 · v1 replayed`],
                tones: ['idle', 'idle', 'warn', 'info'],
              },
            ],
          },
          {
            title: 'Database · Order-42',
            chips: [
              {
                label: 'status · stored version',
                states: ['(none yet)', '(none yet)', 'FILLED · version 2', 'FILLED · version 2 (v1 ignored as stale)'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Partition keeps moving, and the stale replay cannot move Order-42 backwards.', tone: 'ok' },
        ],
      },
    ],
  },
};

function el(tagName: string, properties: Record<string, unknown> = {}, children: HastNode[] = []): HastNode {
  return { type: 'element', tagName, properties, children };
}

function text(value: string): HastNode {
  return { type: 'text', value };
}

function stateSpans(states: string[], tones: Tone[]): HastNode[] {
  return states.map((state, index) =>
    el('span', { className: ['sw-state', `sw-tone-${tones[index] ?? 'idle'}`], 'data-sw-step': String(index + 1) }, [text(state)]),
  );
}

function renderChip(chip: Chip): HastNode {
  const children: HastNode[] = [];
  if (chip.label) children.push(el('span', { className: ['sw-chip-label'] }, [text(chip.label)]));
  if (chip.sub) children.push(el('span', { className: ['sw-chip-sub'] }, [text(chip.sub)]));
  children.push(el('span', { className: ['sw-chip-state'] }, stateSpans(chip.states, chip.tones)));
  return el('div', { className: ['sw-chip'] }, children);
}

function renderSlot(slot: Slot): HastNode {
  return el('div', { className: ['sw-slot'] }, [
    el('span', { className: ['sw-offset'] }, [text(slot.offset)]),
    el('span', { className: ['sw-slot-state'] }, stateSpans(slot.states, slot.tones)),
  ]);
}

function renderLane(lane: Lane): HastNode {
  const head: HastNode[] = [el('span', { className: ['sw-lane-title'] }, [text(lane.title)])];
  if (lane.note) head.push(el('span', { className: ['sw-lane-note'] }, [text(lane.note)]));
  const body: HastNode[] = [];
  if (lane.slots) {
    body.push(
      el('div', { className: ['sw-log'] }, [
        el('div', { className: ['sw-slot', 'sw-slot-head'], 'aria-hidden': 'true' }, [
          el('span', { className: ['sw-offset'] }, [text('#')]),
          el('span', {}, [text('record')]),
        ]),
        ...lane.slots.map(renderSlot),
      ]),
    );
  }
  if (lane.chips) {
    body.push(
      el(
        'div',
        { className: ['sw-chips', lane.layout === 'row' ? 'sw-chips-row' : 'sw-chips-stack'] },
        lane.chips.map(renderChip),
      ),
    );
  }
  return el('div', { className: ['sw-lane'] }, [el('div', { className: ['sw-lane-head'] }, head), ...body]);
}

function renderPath(path: Path, multi: boolean): HastNode {
  const lanes: HastNode[] = [];
  path.lanes.forEach((lane, index) => {
    if (index > 0) lanes.push(el('div', { className: ['sw-arrow'], 'aria-hidden': 'true' }, [text('↓')]));
    lanes.push(renderLane(lane));
  });
  const children: HastNode[] = [el('div', { className: ['sw-stage'] }, lanes)];
  children.push(
    el(
      'div',
      { className: ['sw-result'] },
      path.results.map((result, index) =>
        el(
          'p',
          { className: ['sw-state', 'sw-result-text', `sw-tone-${result.tone}`], 'data-sw-step': String(index + 1) },
          [text(result.text)],
        ),
      ),
    ),
  );
  children.push(
    el(
      'p',
      { className: ['sw-caption'] },
      path.captions.map((caption, index) =>
        el('span', { className: ['sw-state'], 'data-sw-step': String(index + 1) }, [
          el('strong', {}, [text(`Step ${index + 1}: `)]),
          text(caption),
        ]),
      ),
    ),
  );
  if (multi) {
    children.unshift(el('p', { className: ['sw-path-title'] }, [text(path.label)]));
  }
  children.push(
    el(
      'ol',
      { className: ['sw-fallback'] },
      path.captions.map((caption) => el('li', {}, [text(caption)])),
    ),
  );
  return el(
    'div',
    { className: ['sw-path'], 'data-sw-path': path.id, 'data-sw-steps': String(path.captions.length) },
    children,
  );
}

function button(label: string, action: string, extra: Record<string, unknown> = {}): HastNode {
  return el('button', { type: 'button', className: ['sw-btn'], 'data-sw-action': action, ...extra }, [text(label)]);
}

function renderScenario(scenario: Scenario): HastNode {
  const multi = scenario.paths.length > 1;
  const controls: HastNode[] = [];
  if (multi) {
    controls.push(
      el(
        'div',
        { className: ['sw-paths'], role: 'group', 'aria-label': 'Choose a mode' },
        scenario.paths.map((path, index) =>
          el(
            'button',
            {
              type: 'button',
              className: ['sw-btn', 'sw-path-btn'],
              'data-sw-path-btn': path.id,
              'aria-pressed': index === 0 ? 'true' : 'false',
            },
            [text(path.label)],
          ),
        ),
      ),
    );
  }
  const maxSteps = Math.max(...scenario.paths.map((path) => path.captions.length));
  controls.push(
    el('div', { className: ['sw-buttons'] }, [
      button('‹ Prev', 'prev', { 'aria-label': 'Previous step' }),
      button('▶ Play', 'play', { 'aria-pressed': 'false' }),
      button('Next ›', 'next', { 'aria-label': 'Next step' }),
      button('Reset', 'reset', { 'aria-label': 'Reset to step 1' }),
    ]),
  );
  controls.push(
    el('div', { className: ['sw-progress'] }, [
      el(
        'div',
        { className: ['sw-dots'], role: 'group', 'aria-label': 'Steps' },
        Array.from({ length: maxSteps }, (_, index) =>
          el(
            'button',
            {
              type: 'button',
              className: ['sw-dot'],
              'data-sw-dot': String(index + 1),
              'aria-label': `Go to step ${index + 1}`,
            },
            [text(String(index + 1))],
          ),
        ),
      ),
      el('span', { className: ['sw-count'] }, [text(`Step 1 / ${scenario.paths[0].captions.length}`)]),
    ]),
  );

  return el(
    'figure',
    {
      className: ['stepwalk'],
      'data-stepwalk': scenario.id,
      'data-sw-step': '1',
      'data-sw-active-path': scenario.paths[0].id,
      role: 'group',
      'aria-label': `Step-by-step: ${scenario.title}`,
    },
    [
      el('div', { className: ['sw-head'] }, [
        el('span', { className: ['sw-kicker'] }, [text('Step by step')]),
        el('span', { className: ['sw-where'] }, [text(scenario.where)]),
      ]),
      el('div', { className: ['sw-controls'], hidden: true }, controls),
      ...scenario.paths.map((path) => renderPath(path, multi)),
      ...(scenario.fix
        ? [
            el('div', { className: ['sw-fix'] }, [
              el('span', { className: ['sw-fix-badge'] }, [text('Fix')]),
              el('p', { className: ['sw-fix-text'] }, [text(scenario.fix)]),
              ...(scenario.paths.some((p) => p.id === 'fixed')
                ? [
                    el(
                      'button',
                      {
                        type: 'button',
                        className: ['sw-btn', 'sw-fix-run'],
                        'data-sw-path-btn': 'fixed',
                        'data-sw-run-fix': '',
                      },
                      [text('▶ Run with fix')],
                    ),
                  ]
                : []),
            ]),
          ]
        : []),
    ],
  );
}

function langOf(node: HastNode) {
  const props = node.properties ?? {};
  const lang = String(props.dataLanguage ?? props['data-language'] ?? '').toLowerCase();
  if (lang) return lang;
  const className = props.className;
  const classes = Array.isArray(className) ? className : typeof className === 'string' ? className.split(/\s+/) : [];
  const found = classes.map(String).find((name) => name.toLowerCase().startsWith('language-'));
  return found ? found.toLowerCase().slice('language-'.length) : '';
}

function isStepwalk(node: HastNode) {
  if (langOf(node) === 'stepwalk') return true;
  // Unhighlighted fences keep the language class on the inner <code>.
  return (node.children ?? []).some((child) => child.tagName === 'code' && langOf(child) === 'stepwalk');
}

function collectText(node: HastNode): string {
  if (node.type === 'text') return node.value ?? '';
  return (node.children ?? []).map(collectText).join('');
}

/**
 * Turn ```stepwalk fences into interactive step-by-step walkthroughs.
 * The fence body names the scenario (producer, threads, retry).
 * Client behaviour lives in src/scripts/stepwalk.ts.
 */
export function stepwalkPlugin(): HastPluginEntry {
  const plugin = {
    name: 'stepwalk',
    element: {
      filter: ['pre'],
      visit(node: HastNode, ctx: { replaceNode: (node: HastNode, next: HastNode) => void }) {
        const id = collectText(node).trim();
        if (!isStepwalk(node)) return;
        const scenario = scenarios[id];
        if (!scenario) return;
        ctx.replaceNode(node, renderScenario(scenario));
      },
    },
  };
  return plugin as HastPluginEntry;
}
