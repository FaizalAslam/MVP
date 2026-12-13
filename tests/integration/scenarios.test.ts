import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createApplication } from '../../apps/api/src/app.ts';
import { getBooking } from '../../apps/api/src/repositories/bookings.ts';
import { availability, catalogue } from '../../apps/api/src/application/availability.ts';
import { createBooking, respondToRequest } from '../../apps/api/src/application/booking-commands.ts';
import { handleSupport, recoverBooking, providerProgress } from '../../apps/api/src/application/recovery.ts';
import { demoSettings } from '../../apps/api/src/application/demo-scenarios.ts';
import type { SessionUser } from '../../packages/contracts/dist/index.js';

const customer: SessionUser = { id: 'demo-customer', role: 'customer', displayName: 'Ananya', email: 'customer@uc.demo.test', providerId: null };
const professional: SessionUser = { id: 'demo-professional', role: 'professional', displayName: 'Rahul', email: 'rahul@uc.demo.test', providerId: 'primary-professional' };
const key = () => ({ idempotencyKey: randomUUID() });
async function scenario(t: test.TestContext) {
  const app = await createApplication({ databasePath: ':memory:', demoMode: true, seedDemoData: true, demoOperatorKey: 'scenario-test' });
  app.server.listen(0,'127.0.0.1'); await once(app.server,'listening'); app.stopScheduler();
  const address = app.server.address(); assert.ok(address && typeof address !== 'string');
  t.after(async () => { await new Promise<void>(resolve => app.server.close(() => resolve())); app.db.close(); });
  const { db, clock } = app;
  const post = async (path: string, body: Record<string, unknown>, expected = 200) => {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/demo/${path}`, { method: 'POST', headers: {
      Origin: 'http://127.0.0.1:5173', 'X-UC-Request': '1', 'X-Demo-Key': 'scenario-test', 'Content-Type': 'application/json',
    }, body: JSON.stringify({ ...key(), ...body }) });
    const result = await response.json();
    assert.equal(response.status, expected, JSON.stringify(result)); return result;
  };
  const reset = () => ({ ...key(), expectedClockVersion: clock.read().version, confirmed: true, generation: demoSettings(db).generation });
  const change = (setting: string, value: boolean | string, providerId?: string) => post('scenario', { setting, value, providerId, expectedVersion: demoSettings(db).version });
  const advance = (minutes: number) => post('clock/advance', { minutes, expectedClockVersion: clock.read().version });
  const read = (id = 'demo-upcoming') => getBooking(db, customer, id);
  const support = (restore = false) => {
    const b = read();
    return recoverBooking(db, customer, b.id, 'human-support', { ...key(), expectedVersion: b.version, scheduleRevision: b.scheduleRevision,
      channel: 'human_chat', ...(restore ? { confirmedOriginalAssignmentId: b.originalProfessional?.id, assignmentId: b.activeAssignmentId, assignmentVersion: b.assignment?.version } : {}) });
  };
  const select = () => {
    const date = catalogue(db).dates[2]!;
    const result = availability(db, 'ac-service','saket-demo',date);
    const slot = result.slots[0]!;
    return { date, serviceId: 'ac-service', serviceAreaId: 'saket-demo', slotId: slot.id, slotVersion: slot.version,
      quoteVersion: result.service.quoteVersion, address: { line1: 'Demo street', city: 'New Delhi', postalCode: '110017' } };
  };
  await post('reset', reset());
  return { ...app, post, reset, change, advance, read, support, select };
}

test('reset rotates stale keys, assignments and slots, rebuilds jobs once and preserves other customers', async t => {
  const f = await scenario(t);
  f.db.exec("INSERT INTO users VALUES ('another','customer','Other','other@example.test','fixture','2026-01-01T00:00:00Z')");
  const other = { ...customer, id: 'another' };
  const saved = createBooking(f.db, other, f.select(), randomUUID()).booking;
  const request = f.select(), replayKey = randomUUID();
  createBooking(f.db, customer, request, replayKey);
  const unused = f.select();
  await f.advance(85); const previous = f.read();
  assert.equal(f.replacements.offers().length, 2);
  await f.change('noSlots', true);
  const reset = f.reset();
  await f.post('reset', { ...reset, confirmed: false }, 400);
  assert.equal(f.read().activeAssignmentId, previous.activeAssignmentId);
  const result = await f.post('reset', reset);
  assert.deepEqual(await f.post('reset', reset), result);
  assert.equal(f.read().lifecycle, 'confirmed');
  assert.ok(f.read().version > previous.version);
  assert.notEqual(f.read().activeAssignmentId, previous.activeAssignmentId);
  assert.equal(f.replacements.offers().length, 0);
  assert.equal(f.reliability.getState(customer, 'demo-upcoming').stages.length, 9);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM call_attempts').get()?.n, 0);
  assert.deepEqual(getBooking(f.db, other, saved.id), saved);
  assert.throws(() => createBooking(f.db, customer, request, replayKey), /key/);
  assert.throws(() => createBooking(f.db, customer, unused, randomUUID()), /changed/);
  assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(), []);
});

test('scenario controls exercise real availability, stale slot and replacement eligibility checks', async t => {
  const f = await scenario(t);
  const request = f.select();
  await f.change('staleSlots', true);
  assert.throws(() => createBooking(f.db, customer, request, randomUUID()), /changed/);
  await f.change('noSlots', true);
  assert.equal(availability(f.db, 'ac-service','saket-demo',request.date).slots.length, 0);
  await f.change('noSlots', false);
  await f.change('candidate','late_16','replacement-later');
  await f.advance(85);
  const active = () => f.replacements.offers().filter(o => o.state === 'open');
  assert.deepEqual(active().map(o => o.providerId), ['replacement-on-time']);
  for (const variant of ['busy','out_of_area']) {
    await f.change('candidate',variant,'replacement-on-time');
    assert.equal(active().length, 0);
  }
  await f.change('candidate','normal','replacement-later');
  assert.equal(active()[0]?.providerId,'replacement-later');
  await f.advance(50);
  assert.equal(active().length, 0);
  assert.equal(f.read().lifecycle, 'needs_recovery');
});

test('two unanswered calls plus one busy call require follow-up, and an audited delay reserves the full revised time', async t => {
  const f = await scenario(t);
  await f.advance(83); await f.change('nextOutcome','busy'); await f.advance(22);
  const state = f.reliability.getState(customer, 'demo-upcoming');
  assert.deepEqual(state.calls.map(c => c.outcome), ['unanswered','unanswered','busy']);
  assert.equal(state.searchState,null);
  assert.equal(state.followUpRequired,true);
  assert.equal(f.read().history.filter(e => e.type === 'arrival_uncertain').length,1);
  const respond = (minutes: number) => ({ ...key(), expectedBookingVersion: state.bookingVersion,
    expectedAssignmentVersion: state.assignmentVersion, operatorReason: 'Confirmed delay on follow-up', response: 'delayed',
    etaAt: new Date(Date.parse(state.startAt) + minutes * 60000).toISOString() });
  const path = `assignments/${state.assignmentId}/check-in`;
  await f.post(path, respond(160), 409);
  await f.post(path, respond(15));
  const reservation = f.db.prepare("SELECT * FROM reservations WHERE booking_id = 'demo-upcoming' AND status = 'active'").get()!;
  assert.equal(reservation.starts_at, f.read().assignment?.etaAt);
  assert.equal(Date.parse(String(reservation.ends_at)) - Date.parse(String(reservation.starts_at)), 3600000);
  assert.equal(f.read().decisions.length, 0);
});

test('an urgent offered request remains actionable during search and ordinary acceptance is not arrival', async t => {
  const f = await scenario(t);
  const b = f.read();
  f.reliability.respond(professional, b.activeAssignmentId!, { ...key(), expectedBookingVersion: b.version, expectedAssignmentVersion: b.assignment!.version, response: 'on_time' });
  await f.advance(265);
  const request = f.read('demo-request');
  assert.equal(request.lifecycle,'needs_recovery');
  const accepted = respondToRequest(f.db, professional, request.id, 'accept', {
    expectedVersion: request.version, assignmentId: request.activeAssignmentId, assignmentVersion: request.assignment?.version,
  }, randomUUID()).booking;
  assert.equal(accepted.assignment?.checkInResponseAt, null);
  f.reliability.respond(professional, accepted.activeAssignmentId!, { ...key(), expectedBookingVersion: accepted.version, expectedAssignmentVersion: accepted.assignment?.version, response:'on_time' });
  assert.equal(f.replacements.offers().filter(o => o.state === 'open').length, 0);
});

test('only fresh customer confirmation permits a representative to restore the original professional without starting service', async t => {
  const f = await scenario(t);
  await f.advance(85);
  const offer = f.replacements.offers()[0]!;
  f.replacements.accept(offer.providerId, offer.id, { ...key(), expectedOfferVersion: offer.version, expectedBookingVersion: offer.bookingVersion, expectedSearchVersion: offer.searchVersion }, true);
  const replacement = f.read();
  const id = f.support().supportRequests[0]!.id;
  const restore = () => handleSupport(f.db, id, { ...key(), expectedVersion: f.read().version, action: 'reassign' });
  assert.throws(restore, /explicit customer request/);
  f.support(true);
  f.reliability.respond(null, replacement.activeAssignmentId!, { ...key(), response:'delayed', etaAt: new Date(Date.parse(replacement.startAt) + 600000).toISOString(),
    expectedBookingVersion: f.read().version, expectedAssignmentVersion: replacement.assignment?.version, operatorReason:'Revised arrival' }, true);
  assert.throws(restore, /explicit customer request/);
  f.support(true);
  const restored = restore();
  assert.equal(restored.assignment?.professionalName, 'Rahul Sharma');
  assert.equal(restored.lifecycle, 'confirmed');
  assert.ok(restored.assignment?.arrivalReportedAt);
  assert.equal(restored.serviceStartedAt, null);
  assert.equal(restored.originalProfessional, null);
  assert.equal(restored.supportRequests[0]?.state, 'closed');
  assert.equal(f.db.prepare("SELECT count(*) AS n FROM reservations WHERE booking_id = 'demo-upcoming' AND status = 'active'").get()?.n, 1);
  assert.throws(() => providerProgress(f.db, professional, restored.activeAssignmentId!, 'complete', {
    ...key(), expectedVersion: restored.version, assignmentVersion: restored.assignment!.version, scheduleRevision: restored.scheduleRevision,
  }), /explicitly starts/);
  assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(), []);
});
