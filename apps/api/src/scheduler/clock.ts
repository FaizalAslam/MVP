import type { DatabaseSync } from 'node:sqlite';
import { APPOINTMENT_POLICY } from '../../../../packages/contracts/dist/index.js';
import type { SharedClock } from '../../../../packages/contracts/dist/index.js';

export function createClock(db: DatabaseSync, demoMode: boolean, wallNow: () => number = Date.now) {
  // Disabling operator mode restores the single authoritative wall clock for all services.
  if (!demoMode) db.prepare("UPDATE demo_clock SET mode = 'wall', version = version + 1 WHERE singleton = 1 AND mode = 'controlled'").run();
  function read(): SharedClock {
    const row = db.prepare('SELECT * FROM demo_clock WHERE singleton = 1').get()!;
    const controlled = row.mode === 'controlled';
    return { mode: controlled ? 'controlled' : 'wall',
      nowAt: controlled ? String(row.now_at) : new Date(wallNow()).toISOString(),
      version: Number(row.version), timeZone: 'Asia/Kolkata' };
  }
  function set(instant: string) {
    db.prepare("UPDATE demo_clock SET mode = 'controlled', now_at = ?, version = version + 1 WHERE singleton = 1").run(instant);
  }
  return { read, now: () => Date.parse(read().nowAt), set };
}
export type Clock = ReturnType<typeof createClock>;

/** Never step across a deadline just because the wall clock had a fractional minute. */
export function nextCheckpoint(now: number, target: number, due: number[], ringingSince: number[]) {
  const endTimes = ringingSince.map(start => start + APPOINTMENT_POLICY.simulatedCallDurationMinutes * 60_000);
  return [...due, ...endTimes].reduce((next, instant) => instant > now && instant < next ? instant : next, target);
}

export function advanceClock(db: DatabaseSync, clock: Clock, target: number, jump: boolean, tick: () => void) {
  const run = (time: number) => { clock.set(new Date(time).toISOString()); tick(); };
  if (jump) { run(target); return; }
  const deadlines = db.prepare(`SELECT coalesce(retry_at,due_at) AS due FROM scheduled_jobs WHERE state IN ('pending','running','failed')
    UNION ALL SELECT next_attempt_at AS due FROM notification_outbox WHERE state IN ('pending','delivering','failed')`);
  const ringing = db.prepare("SELECT started_at FROM call_attempts WHERE outcome = 'ringing'");
  run(Math.min(target, clock.now()));
  while (clock.now() < target) {
    run(nextCheckpoint(clock.now(), target, deadlines.all().map(row => Date.parse(String(row.due))),
      ringing.all().map(row => Date.parse(String(row.started_at)))));
  }
}
