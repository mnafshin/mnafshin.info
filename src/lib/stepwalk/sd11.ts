import type { Scenario } from './types';

export const sd11Scenarios: Record<string, Scenario> = {
  'sd11-cdc-watermark': {
    id: 'sd11-cdc-watermark',
    title: 'Bulk migration, initial snapshots, and incremental backfill',
    where: 'Snapshot + live CDC',
    fix: 'Incremental (watermarked) snapshots: the connector reads legacy_orders one primary-key chunk at a time while live WAL streaming keeps running, and writes open and close watermark markers around each chunk. If a live update changes a row inside the chunk window, the connector keeps the newer live event and drops the stale snapshot row.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix (naive snapshot)',
        captions: [
          'The backfill starts copying legacy_orders. It reads row 42 with its old value.',
          'While the copy is still running, a live trade updates row 42, and the live change reaches the sink.',
          'Later the slow copy writes the old snapshot value of row 42 to the sink.',
          'The stale snapshot row overwrites the newer live update. The sink now shows old data.',
        ],
        lanes: [
          {
            title: 'legacy_orders · row 42',
            chips: [
              {
                states: ['old value', 'live UPDATE → new value', 'new value', 'new value'],
                tones: ['idle', 'info', 'info', 'info'],
              },
            ],
          },
          {
            title: 'Backfill paths',
            layout: 'row',
            chips: [
              {
                label: 'Snapshot copy',
                states: ['reads row 42 (old value)', 'still copying…', 'writes row 42 (old value)', 'done'],
                tones: ['info', 'warn', 'bad', 'bad'],
              },
              {
                label: 'Live stream',
                states: ['not involved', 'delivers UPDATE of row 42', 'done', 'done'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Sink · Search & Reporting',
            chips: [
              {
                label: 'row 42',
                states: ['(not copied yet)', 'new value (live)', 'new value', 'old value (overwrote live update)'],
                tones: ['idle', 'ok', 'ok', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Stale overwrite: the snapshot copy was older than the live update.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (incremental snapshot + watermarks)',
        captions: [
          'The connector writes an open watermark, then reads one chunk of legacy_orders, including row 42 with its old value.',
          'A live UPDATE changes row 42 inside the chunk window. The live WAL event is streamed to the sink.',
          'The connector writes the close watermark and checks which chunk rows also changed between the two markers.',
          'Row 42 changed live, so its stale snapshot row is dropped. The sink keeps the newer live value.',
        ],
        lanes: [
          {
            title: 'Signal table · watermarks',
            chips: [
              {
                states: ['open watermark written', 'chunk window open', 'close watermark written', 'window closed'],
                tones: ['info', 'info', 'info', 'ok'],
              },
            ],
          },
          {
            title: 'Backfill paths',
            layout: 'row',
            chips: [
              {
                label: 'Incremental snapshot chunk',
                states: ['reads row 42 (old value)', 'holds chunk rows', 'compares with live events', 'drops stale row 42'],
                tones: ['info', 'info', 'warn', 'ok'],
              },
              {
                label: 'Live WAL stream',
                states: ['running', 'UPDATE row 42 streamed', 'UPDATE row 42 kept', 'UPDATE row 42 kept'],
                tones: ['ok', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Sink · Search & Reporting',
            chips: [
              {
                label: 'row 42',
                states: ['(not copied yet)', 'new value (live)', 'new value (live)', 'new value (live) kept'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Newer live event kept, stale snapshot row dropped.', tone: 'ok' },
        ],
      },
    ],
  },
};
