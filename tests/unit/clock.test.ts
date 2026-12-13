import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingDates, indiaDate } from '../../apps/api/src/application/clock.ts';
import { nextCheckpoint } from '../../apps/api/src/scheduler/clock.ts';

test('advances land on exact deadlines and finish ringing calls before later stages', () => {
  const now = Date.parse('2026-12-13T08:49:57.340Z');
  const due = Date.parse('2026-12-13T08:50:00Z');
  assert.equal(nextCheckpoint(now, due + 300_000, [now, due + 120_000, due], []), due);
  assert.equal(nextCheckpoint(due, due + 300_000, [now, due + 120_000], [due]), due + 60_000);
  assert.equal(nextCheckpoint(due, due + 30_000, [now, due], [due]), due + 30_000);
});

test('the 14-day service period changes at midnight in India', () => {
  assert.equal(indiaDate('2026-12-31T18:29:59.999Z'), '2026-12-31');
  const days = bookingDates('2026-12-31T18:30:00Z');
  assert.equal(days.length, 14);
  assert.equal(days[0], '2027-01-01');
  assert.equal(days.at(-1), '2027-01-14');
});
