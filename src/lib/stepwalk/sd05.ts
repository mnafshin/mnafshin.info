import type { Scenario } from './types';

export const sd05Scenarios: Record<string, Scenario> = {
  'sd05-relay-at-least-once': {
    id: 'sd05-relay-at-least-once',
    title: 'What the relay actually guarantees: at-least-once delivery',
    where: 'Outbox relay',
    fix: 'Make the consumer idempotent (SD07): put the outbox event_id in the message headers, and have the consumer record it in processed_events in the same transaction as its business update. A second copy of OrderAccepted is then recognized and skipped.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'The relay reads OrderAccepted for order ORD-4821 from the outbox or WAL.',
          'The relay sends OrderAccepted to Kafka, and Kafka confirms receipt.',
          'The relay crashes before marking the row sent or saving its WAL offset.',
          'On restart, the relay reads the same row again and sends a second copy. The consumer applies OrderAccepted twice.',
        ],
        lanes: [
          {
            title: 'Outbox / WAL',
            chips: [
              {
                label: 'OrderAccepted · ORD-4821',
                states: ['read by relay', 'read by relay', 'not marked sent', 'read again after restart'],
                tones: ['info', 'info', 'warn', 'warn'],
              },
            ],
          },
          {
            title: 'Message relay',
            chips: [
              {
                states: ['reading ORD-4821', 'sent, Kafka confirmed', 'crashes before saving progress', 'restarts, resends'],
                tones: ['info', 'ok', 'bad', 'warn'],
              },
            ],
          },
          {
            title: 'Kafka',
            slots: [
              { offset: '0', states: ['—', 'OrderAccepted · ORD-4821', 'OrderAccepted · ORD-4821', 'OrderAccepted · ORD-4821'], tones: ['idle', 'ok', 'ok', 'ok'] },
              { offset: '1', states: ['—', '—', '—', 'OrderAccepted · ORD-4821 (duplicate)'], tones: ['idle', 'idle', 'idle', 'bad'] },
            ],
          },
          {
            title: 'Downstream consumer',
            chips: [
              {
                states: ['waiting', 'applies OrderAccepted', 'applied once', 'applies the duplicate again'],
                tones: ['idle', 'ok', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'At-least-once delivery: the event is never lost, but the consumer sees it twice.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (consumer dedup on event_id)',
        captions: [
          'The relay sends OrderAccepted for ORD-4821 with its outbox event_id in the message headers. Kafka confirms receipt.',
          'The consumer applies it and records the event_id in processed_events in the same transaction.',
          'The relay crashes before saving its progress, restarts, and sends a second copy with the same event_id.',
          'The consumer sees the event_id is already in processed_events and skips the duplicate. OrderAccepted is applied once.',
        ],
        lanes: [
          {
            title: 'Message relay',
            chips: [
              {
                states: ['sent with event_id header', 'done', 'crashes before saving progress', 'restarts, resends same event_id'],
                tones: ['ok', 'ok', 'bad', 'warn'],
              },
            ],
          },
          {
            title: 'Kafka',
            slots: [
              { offset: '0', states: ['OrderAccepted · event_id', 'OrderAccepted · event_id', 'OrderAccepted · event_id', 'OrderAccepted · event_id'], tones: ['ok', 'ok', 'ok', 'ok'] },
              { offset: '1', states: ['—', '—', '—', 'OrderAccepted · event_id (duplicate)'], tones: ['idle', 'idle', 'idle', 'warn'] },
            ],
          },
          {
            title: 'Downstream consumer · one transaction',
            layout: 'row',
            chips: [
              {
                label: 'processed_events',
                states: ['waiting', 'event_id recorded', 'event_id recorded', 'event_id already there → skip'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
              {
                label: 'business update',
                states: ['not applied', 'applied once', 'applied once', 'applied once'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Effectively once: delivery is still at-least-once, but the duplicate has no second effect.', tone: 'ok' },
        ],
      },
    ],
  },
};
