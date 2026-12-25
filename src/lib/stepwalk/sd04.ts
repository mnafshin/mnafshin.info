import type { Scenario } from './types';

const TOPIC = 'orders.order-accepted.v1';

export const sd04Scenarios: Record<string, Scenario> = {
  'sd04-lost-events': {
    id: 'sd04-lost-events',
    title: 'Publishing after commit: lost events',
    where: 'Dual write',
    fix: 'Transactional outbox (SD05): write the order and an OrderAccepted row into outbox_events in one Postgres transaction. A relay then publishes committed rows to Kafka and retries until Kafka accepts them, so a crash can no longer lose the event.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'Order Intake saves the accepted order in Postgres and the COMMIT succeeds.',
          'Before it can publish, the intake pod crashes (or the network to Kafka drops).',
          `OrderAccepted is never sent to ${TOPIC}.`,
          'The order exists in Postgres, but Booking, Compliance, and Notifications never hear about it.',
        ],
        lanes: [
          {
            title: 'Order Intake',
            chips: [
              {
                states: ['order saved, commit OK', 'pod crashes', 'event lost with the pod', 'nothing left to send'],
                tones: ['ok', 'bad', 'bad', 'bad'],
              },
            ],
          },
          {
            title: 'Postgres · orders',
            chips: [
              {
                label: 'order row',
                states: ['saved', 'saved', 'saved', 'saved (client got success)'],
                tones: ['ok', 'ok', 'ok', 'warn'],
              },
            ],
          },
          {
            title: `Kafka · ${TOPIC}`,
            chips: [
              {
                states: ['no event yet', 'no event', 'OrderAccepted never arrives', 'no OrderAccepted'],
                tones: ['idle', 'idle', 'bad', 'bad'],
              },
            ],
          },
          {
            title: 'Downstream · Booking, Compliance, Notifications',
            chips: [
              {
                states: ['waiting', 'waiting', 'waiting', 'never book, check, or notify'],
                tones: ['idle', 'idle', 'idle', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Lost event: Postgres has the order, Kafka never got OrderAccepted.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (Transactional Outbox)',
        captions: [
          'Order Intake writes the order and an OrderAccepted row in outbox_events in one Postgres transaction, and commits.',
          'The intake pod crashes before the relay publishes anything.',
          `After the restart, the relay reads the committed outbox row and publishes OrderAccepted to ${TOPIC}.`,
          'Kafka confirms receipt. Booking, Compliance, and Notifications get the event: nothing is lost.',
        ],
        lanes: [
          {
            title: 'Order Intake · one transaction',
            chips: [
              {
                states: ['order + outbox row committed', 'pod crashes', 'relay restarts', 'relay done'],
                tones: ['ok', 'warn', 'info', 'ok'],
              },
            ],
          },
          {
            title: 'Postgres',
            layout: 'row',
            chips: [
              {
                label: 'orders',
                states: ['order saved', 'order saved', 'order saved', 'order saved'],
                tones: ['ok', 'ok', 'ok', 'ok'],
              },
              {
                label: 'outbox_events',
                states: ['OrderAccepted row saved', 'row still on disk', 'relay reads the row', 'row marked sent'],
                tones: ['ok', 'ok', 'info', 'ok'],
              },
            ],
          },
          {
            title: `Kafka · ${TOPIC}`,
            chips: [
              {
                states: ['no event yet', 'no event yet', 'OrderAccepted published', 'OrderAccepted delivered'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Downstream · Booking, Compliance, Notifications',
            chips: [
              {
                states: ['waiting', 'waiting', 'receiving', 'book, check, and notify the order'],
                tones: ['idle', 'idle', 'info', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'No lost event: the committed outbox row survives the crash and the relay publishes it.', tone: 'ok' },
        ],
      },
    ],
  },

  'sd04-phantom-events': {
    id: 'sd04-phantom-events',
    title: 'Publishing before commit: phantom events',
    where: 'Dual write',
    fix: 'Transactional outbox (SD05): the OrderAccepted row is written to outbox_events inside the same transaction as the order. If COMMIT fails, the rollback removes both rows, and the relay only publishes committed rows, so no phantom event can reach Kafka.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'Inside the open transaction, Order Intake saves the order and sends OrderAccepted to Kafka before COMMIT.',
          `Kafka accepts OrderAccepted on ${TOPIC}.`,
          'Then COMMIT fails (constraint error, deadlock, or crash), and Postgres rolls the order back.',
          'Kafka cannot undo the record: Booking and Compliance act on an order that does not exist.',
        ],
        lanes: [
          {
            title: 'Order Intake · open transaction',
            chips: [
              {
                states: ['order saved, event sent, not committed', 'waiting for COMMIT', 'COMMIT fails', 'rolled back'],
                tones: ['info', 'info', 'bad', 'bad'],
              },
            ],
          },
          {
            title: 'Postgres · orders',
            chips: [
              {
                label: 'order row',
                states: ['inserted, uncommitted', 'inserted, uncommitted', 'rolled back', 'no order'],
                tones: ['warn', 'warn', 'bad', 'bad'],
              },
            ],
          },
          {
            title: `Kafka · ${TOPIC}`,
            chips: [
              {
                states: ['sending…', 'OrderAccepted accepted', 'OrderAccepted still there', 'OrderAccepted (phantom)'],
                tones: ['info', 'ok', 'warn', 'bad'],
              },
            ],
          },
          {
            title: 'Downstream · Booking, Compliance',
            chips: [
              {
                states: ['waiting', 'waiting', 'reading OrderAccepted', 'act on a nonexistent order'],
                tones: ['idle', 'idle', 'warn', 'bad'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Phantom event: downstream teams see OrderAccepted for an order Postgres rolled back.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (Transactional Outbox)',
        captions: [
          'Inside one transaction, Order Intake writes the order and an OrderAccepted row in outbox_events. Kafka is not called.',
          'COMMIT fails, and Postgres rolls back.',
          'The rollback removes both the order row and the outbox row.',
          'The relay only reads committed rows, so nothing is published and no phantom event exists.',
        ],
        lanes: [
          {
            title: 'Order Intake · one transaction',
            chips: [
              {
                states: ['order + outbox row written, uncommitted', 'COMMIT fails', 'rolled back', 'done'],
                tones: ['info', 'bad', 'warn', 'ok'],
              },
            ],
          },
          {
            title: 'Postgres',
            layout: 'row',
            chips: [
              {
                label: 'orders',
                states: ['inserted, uncommitted', 'rolling back', 'no order', 'no order'],
                tones: ['warn', 'bad', 'idle', 'idle'],
              },
              {
                label: 'outbox_events',
                states: ['OrderAccepted row, uncommitted', 'rolling back', 'no outbox row', 'no outbox row'],
                tones: ['warn', 'bad', 'idle', 'idle'],
              },
            ],
          },
          {
            title: 'Relay',
            chips: [
              {
                states: ['reads committed rows only', 'reads committed rows only', 'finds no committed row', 'publishes nothing'],
                tones: ['idle', 'idle', 'ok', 'ok'],
              },
            ],
          },
          {
            title: `Kafka · ${TOPIC}`,
            chips: [
              {
                states: ['no event', 'no event', 'no event', 'no phantom event'],
                tones: ['idle', 'idle', 'idle', 'ok'],
              },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'No phantom event: the rollback removed the outbox row, so nothing reached Kafka.', tone: 'ok' },
        ],
      },
    ],
  },

  'sd04-out-of-order': {
    id: 'sd04-out-of-order',
    title: 'Out-of-order events without any crash',
    where: 'Dual write',
    fix: 'Transactional outbox (SD05): each transaction writes its event row in commit order, and the relay (for example Debezium log tailing) publishes committed rows in that order, so E1 reaches Kafka before E2.',
    paths: [
      {
        id: 'broken',
        label: 'Without fix',
        captions: [
          'Two requests update the same account. T1 commits first in Postgres, then its thread pauses for garbage collection.',
          'T2 commits second.',
          'T2 publishes E2 to Kafka first, while T1 is still paused.',
          'T1 wakes up and publishes E1 second. Downstream teams saw E2 then E1, but Postgres saved T1 then T2.',
        ],
        lanes: [
          {
            title: 'Requests on the same account',
            layout: 'row',
            chips: [
              {
                label: 'T1',
                sub: 'publishes E1',
                states: ['committed first', 'paused (GC)', 'still paused', 'wakes, publishes E1'],
                tones: ['ok', 'warn', 'warn', 'bad'],
              },
              {
                label: 'T2',
                sub: 'publishes E2',
                states: ['not committed yet', 'committed second', 'publishes E2', 'done'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Postgres · commit order',
            slots: [
              { offset: '1st', states: ['T1', 'T1', 'T1', 'T1'], tones: ['ok', 'ok', 'ok', 'ok'] },
              { offset: '2nd', states: ['—', 'T2', 'T2', 'T2'], tones: ['idle', 'ok', 'ok', 'ok'] },
            ],
          },
          {
            title: 'Kafka · arrival order',
            slots: [
              { offset: '1st', states: ['—', '—', 'E2', 'E2'], tones: ['idle', 'idle', 'bad', 'bad'] },
              { offset: '2nd', states: ['—', '—', '—', 'E1'], tones: ['idle', 'idle', 'idle', 'bad'] },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Out of order without a crash: two separate writes share no commit order.', tone: 'bad' },
        ],
      },
      {
        id: 'fixed',
        label: 'With fix (Transactional Outbox)',
        captions: [
          'T1 commits first, writing its outbox row E1 in the same transaction, then its thread pauses for garbage collection.',
          'T2 commits second and writes its outbox row E2. Neither request calls Kafka.',
          'The relay reads committed outbox rows in commit order and publishes E1 first.',
          'Then the relay publishes E2. Downstream teams see E1 then E2, matching Postgres.',
        ],
        lanes: [
          {
            title: 'Requests on the same account',
            layout: 'row',
            chips: [
              {
                label: 'T1',
                sub: 'writes outbox row E1',
                states: ['committed first', 'paused (GC)', 'paused (GC)', 'paused (GC)'],
                tones: ['ok', 'warn', 'warn', 'warn'],
              },
              {
                label: 'T2',
                sub: 'writes outbox row E2',
                states: ['not committed yet', 'committed second', 'done', 'done'],
                tones: ['idle', 'ok', 'ok', 'ok'],
              },
            ],
          },
          {
            title: 'Postgres · outbox_events (commit order)',
            slots: [
              { offset: '1st', states: ['E1', 'E1', 'E1', 'E1'], tones: ['ok', 'ok', 'ok', 'ok'] },
              { offset: '2nd', states: ['—', 'E2', 'E2', 'E2'], tones: ['idle', 'ok', 'ok', 'ok'] },
            ],
          },
          {
            title: 'Relay → Kafka · publish order',
            slots: [
              { offset: '1st', states: ['—', '—', 'E1', 'E1'], tones: ['idle', 'idle', 'ok', 'ok'] },
              { offset: '2nd', states: ['—', '—', '—', 'E2'], tones: ['idle', 'idle', 'idle', 'ok'] },
            ],
          },
        ],
        results: [
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: '', tone: 'idle' },
          { text: 'Order kept: outbox rows follow commit order, and the relay sends E1 then E2.', tone: 'ok' },
        ],
      },
    ],
  },
};
