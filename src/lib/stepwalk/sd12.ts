import type { Scenario } from './types';

export const sd12Scenarios: Record<string, Scenario> = {
  'sd12-fencing-tokens': {
    id: 'sd12-fencing-tokens',
    title: 'Why a TTL lease alone is unsafe for correctness',
    where: 'Distributed locks',
    fix: 'Pair the lease with a fencing token: a rising number (33, then 34) issued by a consensus-backed lock store each time a lease is granted. The clearing store keeps the highest token it has seen and rejects any write with an older token, so Worker A\'s late write with 33 is refused because 33 < 34.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'Worker A takes the settlement lock with a 10-second TTL.',
          'Right before sending its batch, Worker A hits a 15-second GC pause.',
          'At second 10 the lease expires. Worker B takes the lock and sends the settlement batch.',
          'At second 15 Worker A wakes up, still thinks it owns the lock, and sends the same batch again.',
        ],
        lanes: [
          {
            title: 'Workers',
            layout: 'row',
            chips: [
              {
                label: 'Worker A',
                states: ['holds lock (10 s TTL)', 'GC pause (15 s)…', 'still paused', 'wakes, sends batch again'],
                tones: ['ok', 'warn', 'warn', 'bad'],
              },
              {
                label: 'Worker B',
                states: ['idle', 'idle', 'takes expired lock, sends batch', 'done'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Lock store · lease',
            chips: [
              {
                states: ['held by A', 'held by A', 'expired → held by B', 'held by B'],
                tones: ['ok', 'ok', 'warn', 'warn'],
              },
            ],
          },
          {
            title: 'Clearing broker',
            chips: [
              {
                label: 'settlement batch',
                states: ['not sent', 'not sent', 'sent once by B', 'sent twice (A again)'],
                tones: ['idle', 'idle', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Double settlement: the lease expired, but nothing stopped the paused worker.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (fencing tokens 33 and 34)',
        captions: [
          'Worker A gets the lock with fencing token 33, then pauses in GC before writing.',
          'Its lease expires. Worker B gets the lock with token 34 and writes the settlement with token 34.',
          'The clearing store accepts B\'s write and saves 34 as the highest token seen.',
          'Worker A wakes up and sends its late write with token 33. The store sees 33 < 34 and rejects it.',
        ],
        lanes: [
          {
            title: 'Workers',
            layout: 'row',
            chips: [
              {
                label: 'Worker A',
                states: ['lock granted, token 33', 'GC pause…', 'still paused', 'late write, token 33'],
                tones: ['ok', 'warn', 'warn', 'bad'],
              },
              {
                label: 'Worker B',
                states: ['idle', 'lock granted, token 34; writes', 'done', 'done'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Lock store · lease + token',
            chips: [
              {
                states: ['held by A (token 33)', 'expired → held by B (token 34)', 'held by B', 'held by B'],
                tones: ['ok', 'warn', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Clearing store',
            layout: 'row',
            chips: [
              {
                label: 'settlement',
                states: ['not written', 'written by B', 'written by B', 'written once (A rejected)'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
              {
                label: 'highest token seen',
                states: ['(none)', '34', '34', '34 (33 < 34 → rejected)'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'One settlement: the store rejected the stale write because its token 33 is older than 34.', tone: 'ok' },
        ],
      },
    ],
  },

  'sd12-optimistic-etag': {
    id: 'sd12-optimistic-etag',
    title: 'Optimistic concurrency across service boundaries',
    where: 'Optimistic checks',
    fix: 'Optimistic concurrency: every read returns ETag: "7", and every write must send If-Match with that version. The stale PATCH matches zero rows and gets 412 Precondition Failed, so the trader\'s app reloads ord-4821, sees CANCELLED, and stops instead of overwriting it.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'The trader\'s app and the risk service both read open order ord-4821.',
          'The risk service cancels the order first: status = CANCELLED.',
          'The trader\'s stale update arrives and raises the limit price to 142.50, with no version check.',
          'The second write wipes out the first: the cancelled order is overwritten. This is a lost update.',
        ],
        lanes: [
          {
            title: 'Callers',
            layout: 'row',
            chips: [
              {
                label: "Trader's app",
                states: ['reads ord-4821 (open)', 'editing limit price…', 'PATCH limitPrice 142.50', 'done'],
                tones: ['info', 'info', 'bad', 'bad'],
              },
              {
                label: 'Risk service',
                states: ['reads ord-4821 (open)', 'PATCH status CANCELLED', 'done', 'done'],
                tones: ['info', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Order service · ord-4821',
            chips: [
              {
                label: 'status',
                states: ['open', 'CANCELLED', 'CANCELLED', 'overwritten by trader\'s stale write'],
                tones: ['idle', 'ok', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Lost update: the risk service\'s cancellation is gone.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (ETag / If-Match)',
        captions: [
          'Both callers read ord-4821 and get ETag: "7".',
          'The risk service cancels with If-Match: "7". It succeeds, and the version becomes "8".',
          'The trader\'s stale PATCH arrives with If-Match: "7". Zero rows match, so the API returns 412 Precondition Failed.',
          'The trader\'s app reloads ord-4821, sees it is now CANCELLED, and stops instead of overwriting it.',
        ],
        lanes: [
          {
            title: 'Callers',
            layout: 'row',
            chips: [
              {
                label: "Trader's app",
                states: ['GET → ETag: "7"', 'editing limit price…', 'PATCH If-Match: "7" → 412', 'reloads, sees CANCELLED, stops'],
                tones: ['info', 'info', 'warn', 'ok'],
              },
              {
                label: 'Risk service',
                states: ['GET → ETag: "7"', 'PATCH If-Match: "7" → 200, ETag: "8"', 'done', 'done'],
                tones: ['info', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Order service · ord-4821',
            layout: 'row',
            chips: [
              {
                label: 'status',
                states: ['open', 'CANCELLED', 'CANCELLED', 'CANCELLED'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
              {
                label: 'version',
                states: ['"7"', '"8"', '"8" (WHERE version = 7 → 0 rows)', '"8"'],
                tones: ['info', 'ok', 'warn', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'No lost update: the stale write was refused, and the cancellation stays.', tone: 'ok' },
        ],
      },
    ],
  },
};
