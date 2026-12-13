import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { DemoState } from '../../../../packages/contracts/dist/index.js';
import { seedAppointments } from '../db/demo-seed.ts';
import type { Clock } from '../scheduler/clock.ts';
import { seedBookableAvailability } from './availability.ts';
import { bookingDates } from './clock.ts';
import { ApiError } from './errors.ts';
import { extendReplacementPool } from './replacements.ts';

type Input = Record<string, unknown>;

export function demoSettings(db: DatabaseSync): DemoState['settings'] {
  const row = db.prepare('SELECT * FROM demo_scenarios').get()!;
  return {
    version: Number(row.version), generation: Number(row.generation),
    noSlots: !!row.no_slots, pauseUpdates: !!row.pause_updates,
    nextOutcome: String(row.next_outcome),
    supportAvailable: !!db.prepare('SELECT support_available FROM recovery_settings').get()?.support_available,
    failedDeliveries: Number(db.prepare("SELECT COUNT(*) AS n FROM notification_outbox WHERE state = 'failed'").get()?.n),
    candidates: db.prepare(`SELECT p.id,p.name,s.scenario FROM providers p JOIN replacement_provider_settings s ON s.provider_id = p.id
      WHERE p.demo_only = 1 AND p.user_id IS NULL ORDER BY s.arrival_offset_minutes`).all() as unknown as DemoState['settings']['candidates'],
  };
}

export function demoAudit(db: DatabaseSync): DemoState['audit'] {
  // Never send raw event payloads, address snapshots or account details to the panel.
  return db.prepare(`SELECT id,booking_id AS bookingId,type,occurred_at AS occurredAt,actor,actor_id AS actorId,
    simulated_actor_id AS simulatedActorId,aggregate_version AS version,
    coalesce(json_extract(payload,'$.operatorReason'),json_extract(payload,'$.message')) AS note
    FROM domain_events ORDER BY rowid DESC LIMIT 150`).all() as unknown as DemoState['audit'];
}

export function auditOperator(db: DatabaseSync, clock: Clock, type: string, message: string) {
  db.prepare(`INSERT INTO domain_events VALUES (?, NULL, ?, 'demo_operator','local-demo-operator', NULL, ?, ?, ?)`)
    .run(randomUUID(), clock.read().version, type, clock.read().nowAt, JSON.stringify({ message }));
}

export function clearSimulations(db: DatabaseSync) {
  db.exec(`UPDATE demo_scenarios SET no_slots = 0, pause_updates = 0, next_outcome = 'unanswered', version = version + 1;
    UPDATE replacement_provider_settings SET scenario = 'normal' WHERE scenario != 'normal';
    UPDATE recovery_settings SET support_available = 1;
    UPDATE reliability_settings SET fail_inbox_delivery = 0;`);
}

function rotateSlots(db: DatabaseSync) {
  db.exec('UPDATE provider_availability SET version = version + 1 WHERE provider_id IN (SELECT id FROM providers WHERE demo_only = 1)');
}

/** Run under the same write lock as the reset key, clock and scheduler. */
export function resetDemo(db: DatabaseSync, clock: Clock, body: Input) {
  if (body.confirmed !== true || !db.prepare("SELECT id FROM seed_runs WHERE id = 'phase-2-demo-v1'").get()) {
    throw new ApiError(400, 'INVALID_INPUT', 'Confirm a reset of the seeded demo account.');
  }
  if (body.expectedClockVersion !== clock.read().version || body.generation !== demoSettings(db).generation) {
    throw new ApiError(409, 'VERSION_CONFLICT', 'The scenario changed. Review it before resetting.');
  }
  const version = Number(db.prepare("SELECT max(version) AS v FROM bookings WHERE customer_id = 'demo-customer'").get()?.v ?? 1) + 1;
  // A temporary ID set scopes every deletion, including dependent calls and outbox rows.
  // Preserve old keys as tombstones so a delayed retry cannot recreate a removed appointment.
  db.exec(`CREATE TEMP TABLE reset_bookings AS SELECT id FROM bookings WHERE customer_id = 'demo-customer';
    UPDATE idempotency_records SET request_hash = 'reset', result = '{}' WHERE
      json_extract(result,'$.id') IN reset_bookings OR json_extract(result,'$.bookingId') IN reset_bookings
      OR command IN (SELECT 'check-in:' || id FROM assignments WHERE booking_id IN reset_bookings)
      OR command IN (SELECT 'notification-read:' || id FROM notifications WHERE booking_id IN reset_bookings)
      OR command IN (SELECT 'call-outcome:' || id FROM call_attempts WHERE cycle_id IN
        (SELECT id FROM check_in_cycles WHERE booking_id IN reset_bookings));
    DELETE FROM notification_outbox WHERE notification_id IN (SELECT id FROM notifications WHERE booking_id IN reset_bookings);
    DELETE FROM notifications WHERE booking_id IN reset_bookings;
    DELETE FROM domain_events WHERE booking_id IN reset_bookings;
    DELETE FROM support_requests WHERE booking_id IN reset_bookings;
    DELETE FROM customer_decisions WHERE booking_id IN reset_bookings;
    DELETE FROM replacement_offers WHERE search_id IN (SELECT id FROM replacement_searches WHERE booking_id IN reset_bookings);
    DELETE FROM replacement_searches WHERE booking_id IN reset_bookings;
    DELETE FROM call_attempts WHERE cycle_id IN (SELECT id FROM check_in_cycles WHERE booking_id IN reset_bookings);
    DELETE FROM scheduled_jobs WHERE cycle_id IN (SELECT id FROM check_in_cycles WHERE booking_id IN reset_bookings);
    DELETE FROM check_in_cycles WHERE booking_id IN reset_bookings;
    DELETE FROM reservations WHERE booking_id IN reset_bookings;
    DELETE FROM assignments WHERE booking_id IN reset_bookings;
    DELETE FROM booking_schedule_history WHERE booking_id IN reset_bookings;
    DELETE FROM bookings WHERE id IN reset_bookings;
    DROP TABLE temp.reset_bookings;
    UPDATE demo_scenarios SET generation = generation + 1;`);
  clearSimulations(db);
  const reserved = db.prepare(`SELECT 1 FROM reservations WHERE status = 'active' AND provider_id = 'primary-professional'
    AND starts_at < ? AND ends_at > ? LIMIT 1`);
  const times = bookingDates(new Date().toISOString()).map(day => Date.parse(`${day}T15:00:00+05:30`));
  const start = times.find(time => [0,3].every(hour => !reserved.get(new Date(time + (hour + 1) * 3600000).toISOString(), new Date(time + hour * 3600000).toISOString())));
  if (!start) throw new ApiError(409, 'SLOT_UNAVAILABLE', 'No free demo day. Your current scenario has been preserved.');
  clock.set(new Date(start - 120 * 60_000).toISOString());
  seedAppointments(db, clock.now(), start, version);
  seedBookableAvailability(db);
  extendReplacementPool(db, clock);
  rotateSlots(db);
  auditOperator(db, clock, 'demo_reset', 'Restored the seeded customer appointments and shared clock.');
}

export function changeScenario(db: DatabaseSync, clock: Clock, body: Input) {
  const { setting, value } = body;
  if (body.expectedVersion !== demoSettings(db).version) throw new ApiError(409, 'VERSION_CONFLICT', 'Refresh the scenario controls before changing them.');
  if (setting === 'candidate' && typeof value === 'string' && ['normal','busy','out_of_area','late_16'].includes(value)) {
    const result = db.prepare(`UPDATE replacement_provider_settings SET scenario = ?, version = version + 1
      WHERE provider_id = ? AND provider_id IN (SELECT id FROM providers WHERE demo_only = 1 AND user_id IS NULL)`).run(value, String(body.providerId));
    if (!result.changes) throw new ApiError(400, 'INVALID_INPUT', 'Select a demo replacement professional.');
    rotateSlots(db);
  } else if (setting === 'nextOutcome' && typeof value === 'string' && ['unanswered','answered','busy','failed'].includes(value)) {
    db.prepare('UPDATE demo_scenarios SET next_outcome = ?').run(value);
  } else if (setting === 'noSlots' && typeof value === 'boolean') {
    db.prepare('UPDATE demo_scenarios SET no_slots = ?').run(Number(value));
    rotateSlots(db);
  } else if (setting === 'supportAvailable' && typeof value === 'boolean') {
    db.prepare('UPDATE recovery_settings SET support_available = ?').run(Number(value));
  } else if (setting === 'pauseUpdates' && typeof value === 'boolean') {
    db.prepare('UPDATE demo_scenarios SET pause_updates = ?').run(Number(value));
  } else if (setting === 'staleSlots' && value === true) {
    rotateSlots(db);
  } else throw new ApiError(400, 'INVALID_INPUT', 'Choose a supported scenario.');
  db.exec('UPDATE demo_scenarios SET version = version + 1');
  auditOperator(db, clock, 'demo_scenario_changed', `${setting === 'candidate' ? body.providerId : setting} → ${value}`);
}
