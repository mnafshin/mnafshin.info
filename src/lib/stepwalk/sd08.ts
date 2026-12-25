import type { Scenario } from './types';

const A = 'OrderAccepted';
const C = 'OrderCancelled';

export const sd08Scenarios: Record<string, Scenario> = {
  'sd08-retry-topic-race': {
    id: 'sd08-retry-topic-race',
    title: 'Blocking vs non-blocking retries',
    where: 'Non-blocking retries',
    fix: 'Keep non-blocking retries for throughput, and guard against out-of-order states with a version or state check: when the parked OrderAccepted is replayed from orders.retry.1m, Booking sees the order is already CANCELLED (or has a newer version) and ignores the stale event.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          `Booking fails to process ${A} because of a transient error and moves it to orders.retry.1m.`,
          `${A} waits in orders.retry.1m while Booking commits the main offset and keeps moving.`,
          `A new ${C} for the same order lands on the main topic and runs first: the order is cancelled.`,
          `One minute later, orders.retry.1m replays ${A}, which runs on the cancelled order and revives it.`,
        ],
        lanes: [
          {
            title: 'Main topic · orders.events',
            slots: [
              { offset: '0', states: [`${A} — failed`, `${A} — moved aside`, `${A} — moved aside`, `${A} — moved aside`], tones: ['bad', 'warn', 'warn', 'warn'] },
              { offset: '1', states: ['—', '—', `${C} — runs first`, `${C} — done`], tones: ['idle', 'idle', 'info', 'ok'] },
            ],
          },
          {
            title: 'Retry topic · orders.retry.1m',
            chips: [
              {
                states: [`${A} parked`, `${A} waiting (1 min)`, `${A} waiting (1 min)`, `${A} replayed`],
                tones: ['warn', 'warn', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'Booking · order state',
            chips: [
              {
                label: 'status',
                states: ['(none yet)', '(none yet)', 'CANCELLED', 'ACCEPTED (stale replay revived it)'],
                tones: ['idle', 'idle', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Out of order: the late OrderAccepted overwrote the cancellation.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (version/state guard)',
        captions: [
          `Same start: ${A} fails and is parked in orders.retry.1m, so healthy orders keep moving.`,
          `${C} for the same order lands on the main topic and runs first: the order is cancelled.`,
          `One minute later, orders.retry.1m replays ${A}.`,
          `The state guard sees the order is already CANCELLED and ignores the stale ${A}. Status stays CANCELLED.`,
        ],
        lanes: [
          {
            title: 'Main topic · orders.events',
            slots: [
              { offset: '0', states: [`${A} — moved aside`, `${A} — moved aside`, `${A} — moved aside`, `${A} — moved aside`], tones: ['warn', 'warn', 'warn', 'warn'] },
              { offset: '1', states: ['—', `${C} — runs first`, `${C} — done`, `${C} — done`], tones: ['idle', 'info', 'ok', 'ok'] },
            ],
          },
          {
            title: 'Retry topic · orders.retry.1m',
            chips: [
              {
                states: [`${A} parked`, `${A} waiting (1 min)`, `${A} replayed`, `${A} checked by guard`],
                tones: ['warn', 'warn', 'info', 'ok'],
              },
            ],
          },
          {
            title: 'Booking · order state',
            chips: [
              {
                label: 'status',
                states: ['(none yet)', 'CANCELLED', 'CANCELLED', 'CANCELLED (stale OrderAccepted ignored)'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Throughput kept, and the stale replay cannot move the order backwards.', tone: 'ok' },
        ],
      },
    ],
  },
};
