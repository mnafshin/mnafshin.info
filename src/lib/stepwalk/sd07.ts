import type { Scenario } from './types';

const KEY = 'Idempotency-Key: 8e03978e-…';

export const sd07Scenarios: Record<string, Scenario> = {
  'sd07-idempotency-key': {
    id: 'sd07-idempotency-key',
    title: 'Making HTTP writes safe with Idempotency-Key',
    where: 'HTTP writes',
    fix: 'The client sends a unique Idempotency-Key per order. The server stores the key with the order and the saved response in one transaction, returns that saved response on a later retry, and answers 409 Conflict while the first call with that key is still running.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'The trading app calls POST /orders to place BUY 100 AAPL for ACC-42.',
          'The server saves the order, but the link drops before the reply reaches the app.',
          'The app cannot tell whether the order was saved, so it retries POST /orders.',
          'The server treats the retry as a new call and saves a second order: the trade is placed twice.',
        ],
        lanes: [
          {
            title: 'Trading app',
            chips: [
              {
                states: ['POST /orders sent', 'waiting for reply…', 'no reply, retrying POST /orders', 'retry done'],
                tones: ['info', 'warn', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'Order Intake · POST /orders',
            chips: [
              {
                states: ['saving order', 'order saved, reply lost', 'retry arrives', 'saves the retry as a new order'],
                tones: ['info', 'warn', 'info', 'bad'],
              },
            ],
          },
          {
            title: 'Postgres · orders',
            chips: [
              {
                label: 'ACC-42 · BUY 100 AAPL',
                states: ['(none yet)', '1 order', '1 order', '2 orders (duplicate trade)'],
                tones: ['idle', 'ok', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Duplicate trade: a plain POST /orders retry places the same order twice.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (Idempotency-Key)',
        captions: [
          `The app sends POST /orders with ${KEY}. The server writes an IN_PROGRESS row for that key, then saves the order.`,
          'A concurrent retry with the same key arrives while the first call is still running, and gets 409 Conflict.',
          'The first call commits the order and the saved response together, but the link drops before the reply arrives.',
          'The app retries later with the same key. The server skips the write and returns the saved response: one order only.',
        ],
        lanes: [
          {
            title: 'Trading app',
            chips: [
              {
                sub: KEY,
                states: ['POST /orders sent', 'concurrent retry sent', 'no reply, will retry later', 'retry gets saved response'],
                tones: ['info', 'warn', 'warn', 'ok'],
              },
            ],
          },
          {
            title: 'Order Intake · idempotency store',
            chips: [
              {
                label: 'key 8e03978e-…',
                states: ['IN_PROGRESS', 'IN_PROGRESS → retry gets 409', 'COMPLETED + saved response', 'COMPLETED → returns saved response'],
                tones: ['info', 'warn', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Postgres · orders',
            chips: [
              {
                label: 'ACC-42 · BUY 100 AAPL',
                states: ['saving…', 'saving…', '1 order (committed with response)', '1 order (no second write)'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Reply lost, but the saved response is stored with the order.', tone: 'warn' },
          { text: 'One trade: the retry replays the saved response instead of placing a new order.', tone: 'ok' },
        ],
      },
    ],
  },

  'sd07-dedup-cache': {
    id: 'sd07-dedup-cache',
    title: 'Why external dedup caches still leak duplicates',
    where: 'Event consumers',
    fix: 'Make the dedup check part of the same database transaction as the business update: Booking inserts event_id into processed_events and updates the balance in one Postgres transaction. A crash commits both or rolls back both, so the retry is always safe.',
    paths: [
      {
        id: 'redis-first',
        label: 'Without fix (Redis first)',
        captions: [
          'OrderAccepted arrives at Booking. Booking calls SETNX event_id in Redis first, and Redis marks the event done.',
          'Booking crashes before it updates the balance in Postgres.',
          'The event is delivered again. Booking calls SETNX, and Redis says the event is already done.',
          'Booking skips the retry: the debit never ran, and data is lost.',
        ],
        lanes: [
          {
            title: 'Booking',
            chips: [
              {
                states: ['SETNX event_id → new', 'crashes', 'redelivery: SETNX → already set', 'skips the debit'],
                tones: ['info', 'bad', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'Redis · separate cache',
            chips: [
              {
                label: 'event_id',
                states: ['marked done', 'marked done', 'already done', 'already done'],
                tones: ['ok', 'ok', 'warn', 'warn'],
              },
            ],
          },
          {
            title: 'Postgres · cash_accounts',
            chips: [
              {
                label: 'balance',
                states: ['unchanged', 'unchanged (no debit)', 'unchanged', 'never debited'],
                tones: ['idle', 'bad', 'bad', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Lost debit: Redis says done, but Postgres never ran the debit.', tone: 'bad' },
        ],
      },
      {
        id: 'postgres-first',
        label: 'Without fix (Postgres first)',
        captions: [
          'OrderAccepted arrives at Booking. This time Booking updates the balance in Postgres first.',
          'Postgres commits the debit, then Booking crashes before it writes the key to Redis.',
          'The event is delivered again. Redis has no key, so Booking treats it as new.',
          'Booking runs the debit a second time: the balance is debited twice.',
        ],
        lanes: [
          {
            title: 'Booking',
            chips: [
              {
                states: ['debiting in Postgres', 'crashes after commit', 'redelivery: Redis has no key', 'debits again'],
                tones: ['info', 'bad', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'Postgres · cash_accounts',
            chips: [
              {
                label: 'balance',
                states: ['debiting…', 'debited once (committed)', 'debited once', 'debited twice'],
                tones: ['info', 'ok', 'ok', 'bad'],
              },
            ],
          },
          {
            title: 'Redis · separate cache',
            chips: [
              {
                label: 'event_id',
                states: ['not written yet', 'not written (crash)', 'no key', 'no key'],
                tones: ['idle', 'bad', 'warn', 'warn'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Double debit: the crash left no Redis key, so the retry ran the debit again.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (processed_events in one transaction)',
        captions: [
          'OrderAccepted arrives. In one Postgres transaction, Booking inserts event_id into processed_events and debits the balance.',
          'Booking crashes before COMMIT. Postgres rolls back both the marker and the debit.',
          'The event is delivered again. The insert into processed_events succeeds (1 row), and the debit runs once.',
          'A later duplicate finds the marker (0 rows inserted), so Booking skips the debit and commits its offset.',
        ],
        lanes: [
          {
            title: 'Booking · single DB transaction',
            chips: [
              {
                states: ['INSERT processed_events + debit', 'crashes before COMMIT', 'redelivery: 1 row inserted, debit', 'duplicate: 0 rows, skip'],
                tones: ['info', 'bad', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Postgres · one transaction',
            layout: 'row',
            chips: [
              {
                label: 'processed_events',
                sub: 'event_id',
                states: ['inserted, uncommitted', 'rolled back', 'committed', 'already there'],
                tones: ['warn', 'idle', 'ok', 'ok'],
              },
              {
                label: 'cash_accounts',
                sub: 'balance',
                states: ['debit, uncommitted', 'rolled back', 'debited once', 'debited once'],
                tones: ['warn', 'idle', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: 'Rolled back together: no marker without a debit, and no debit without a marker.', tone: 'info' },
          { text: '', tone: 'idle' },
          { text: 'Exactly one debit, no matter when the crash happens or how often the event repeats.', tone: 'ok' },
        ],
      },
    ],
  },
};
