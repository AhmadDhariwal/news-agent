import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideEdition, editionTimeMs, karachiTime } from '../../../src/editions/schedule.js';

const slots = ['10:00', '11:00', '15:00', '18:00', '21:00'];
const sent = (date, ...list) => list.map((slot) => ({ date, slot, status: 'sent' }));
const yesterday = sent('2026-12-27', ...slots);
const decide = (now, editions, sinceMs = 0) =>
  decideEdition({ nowMs: Date.parse(now), slots, maxLateMinutes: 180, sinceMs, editions });

test('Karachi is five hours ahead of UTC, across midnight', () => {
  assert.deepEqual(karachiTime(Date.parse('2026-12-28T18:59:00Z')), {
    date: '2026-12-28',
    time: '23:59',
  });
  assert.deepEqual(karachiTime(Date.parse('2026-12-28T19:00:00Z')), {
    date: '2026-12-29',
    time: '00:00',
  });
  assert.equal(
    editionTimeMs({ date: '2026-12-28', slot: '10:00' }),
    Date.parse('2026-12-28T05:00:00Z'),
  );
});

test('each scheduled UTC run finds its own slot', () => {
  const runs = { '05': '10:00', '06': '11:00', 10: '15:00', 13: '18:00', 16: '21:00' };
  for (const [hour, slot] of Object.entries(runs)) {
    const before = slots.slice(0, slots.indexOf(slot));
    const { due, skipped } = decide(`2026-12-28T${hour}:00:20Z`, [
      ...yesterday,
      ...sent('2026-12-28', ...before),
    ]);
    assert.deepEqual(due, { date: '2026-12-28', slot, lateMinutes: 0 });
    assert.deepEqual(skipped, []);
  }
});

test('nothing is sent before the slot time', () => {
  assert.equal(decide('2026-12-28T04:59:59Z', yesterday).due, null);
});

test('collect-only runs at 02:00 and 07:00 Karachi send nothing', () => {
  assert.equal(decide('2026-12-27T21:00:30Z', yesterday).due, null);
  assert.equal(decide('2026-12-28T02:00:30Z', yesterday).due, null);
});

test('a late slot is caught up under three hours only', () => {
  const done = [...yesterday, ...sent('2026-12-28', '10:00')];
  assert.equal(decide('2026-12-28T08:59:00Z', done).due.slot, '11:00');
  const late = decide('2026-12-28T09:00:00Z', done);
  assert.equal(late.due, null);
  assert.deepEqual(late.skipped, [{ date: '2026-12-28', slot: '11:00' }]);
});

test('when two slots were missed only the newest is sent', () => {
  const { due, skipped } = decide('2026-12-28T06:00:10Z', yesterday);
  assert.equal(due.slot, '11:00');
  assert.deepEqual(skipped, [{ date: '2026-12-28', slot: '10:00' }]);
});

test('catch-up of 21:00 works after Karachi midnight and keeps its date', () => {
  const done = [...yesterday, ...sent('2026-12-28', '10:00', '11:00', '15:00', '18:00')];
  assert.deepEqual(decide('2026-12-28T18:59:00Z', done).due, {
    date: '2026-12-28',
    slot: '21:00',
    lateMinutes: 179,
  });
  assert.deepEqual(decide('2026-12-28T19:01:00Z', done).skipped, [
    { date: '2026-12-28', slot: '21:00' },
  ]);
});

test('sending, failed and skipped editions are never sent again; pending is', () => {
  for (const status of ['sending', 'sent', 'failed', 'skipped']) {
    assert.equal(
      decide('2026-12-28T05:01:00Z', [...yesterday, { date: '2026-12-28', slot: '10:00', status }])
        .due,
      null,
    );
  }
  assert.equal(
    decide('2026-12-28T05:01:00Z', [
      ...yesterday,
      { date: '2026-12-28', slot: '10:00', status: 'pending' },
    ]).due.slot,
    '10:00',
  );
});

test('a new installation does not report old slots as missed', () => {
  const { due, skipped } = decide('2026-12-28T10:05:00Z', [], Date.parse('2026-12-28T09:30:00Z'));
  assert.equal(due.slot, '15:00');
  assert.deepEqual(skipped, []);
});
