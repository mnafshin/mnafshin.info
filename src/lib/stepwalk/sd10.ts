import type { Scenario } from './types';

export const sd10Scenarios: Record<string, Scenario> = {
  'sd10-saga-tombstone': {
    id: 'sd10-saga-tombstone',
    title: 'Guarding against missing isolation',
    where: 'Saga isolation',
    fix: 'Save a CANCELLED tombstone for that orderId when the cancel or releaseFunds runs. When the late reserveFunds shows up, it sees the tombstone and stops instead of leaving an orphan hold.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'The saga starts: reserveFunds for the order is sent to Cash/Margin Reservation, but it is slow to arrive.',
          'A timeout or user cancel sends releaseFunds first.',
          'releaseFunds finds no hold for this order, so it does nothing.',
          'The slow reserveFunds finally arrives and creates the hold. Nothing will release it: an orphan hold.',
        ],
        lanes: [
          {
            title: 'Saga · messages to Cash/Margin Reservation',
            layout: 'row',
            chips: [
              {
                label: 'reserveFunds',
                states: ['sent, slow…', 'still on the way…', 'still on the way…', 'arrives late'],
                tones: ['info', 'warn', 'warn', 'bad'],
              },
              {
                label: 'releaseFunds',
                states: ['not sent', 'sent by cancel', 'processed: no hold found', 'done'],
                tones: ['idle', 'warn', 'warn', 'idle'],
              },
            ],
          },
          {
            title: 'Cash/Margin Reservation',
            chips: [
              {
                label: 'hold for orderId',
                states: ['(none)', '(none)', '(none)', 'RESERVED (orphan hold)'],
                tones: ['idle', 'idle', 'idle', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Orphan hold: the cash stays reserved for a cancelled order.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (CANCELLED tombstone)',
        captions: [
          'The saga starts: reserveFunds is sent to Cash/Margin Reservation, but it is slow to arrive.',
          'A timeout or user cancel sends releaseFunds first, and a CANCELLED tombstone is saved for that orderId.',
          'The slow reserveFunds finally arrives.',
          'reserveFunds sees the CANCELLED tombstone and stops. No hold is created, so there is no orphan hold.',
        ],
        lanes: [
          {
            title: 'Saga · messages to Cash/Margin Reservation',
            layout: 'row',
            chips: [
              {
                label: 'reserveFunds',
                states: ['sent, slow…', 'still on the way…', 'arrives late', 'sees tombstone, stops'],
                tones: ['info', 'warn', 'warn', 'ok'],
              },
              {
                label: 'releaseFunds',
                states: ['not sent', 'sent by cancel', 'done', 'done'],
                tones: ['idle', 'warn', 'idle', 'idle'],
              },
            ],
          },
          {
            title: 'Cash/Margin Reservation',
            layout: 'row',
            chips: [
              {
                label: 'tombstone for orderId',
                states: ['(none)', 'CANCELLED saved', 'CANCELLED', 'CANCELLED'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
              {
                label: 'hold for orderId',
                states: ['(none)', '(none)', '(none)', '(none) — no orphan hold'],
                tones: ['idle', 'idle', 'idle', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Clean stop: the late reserveFunds is rejected by the tombstone.', tone: 'ok' },
        ],
      },
    ],
  },
};
