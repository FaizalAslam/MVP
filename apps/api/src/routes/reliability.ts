import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import type { DemoState } from '../../../../packages/contracts/dist/index.js';
import type { createAuthService } from '../auth/service.ts';
import { changeScenario, demoAudit, demoSettings, resetDemo, auditOperator } from '../application/demo-scenarios.ts';
import { handleSupport } from '../application/recovery.ts';
import { extendReplacementPool, type ReplacementService } from '../application/replacements.ts';
import { seedBookableAvailability } from '../application/availability.ts';
import { ApiError } from '../application/errors.ts';
import { idempotent } from '../application/idempotency.ts';
import { transaction } from '../db/connection.ts';
import { advanceClock, type Clock } from '../scheduler/clock.ts';
import type { ReliabilityService } from '../scheduler/reliability.ts';
import { json, readJson } from './http.ts';

const hash = (value: string) => createHash('sha256').update(value).digest();
function method(request: IncomingMessage, expected: string) {
  if (request.method !== expected) throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'This action is not available.');
}
export function createReliabilityRoutes(db: DatabaseSync, auth: ReturnType<typeof createAuthService>, clock: Clock, service: ReliabilityService, replacements: ReplacementService,
  options: { demoMode?: boolean; demoOperatorKey?: string }) {
  function operator(request: IncomingMessage) {
    if (!options.demoMode) throw new ApiError(404, 'NOT_FOUND', 'Endpoint not available.');
    const key = request.headers['x-demo-key'];
    if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket.remoteAddress ?? '') || typeof key !== 'string' ||
      !options.demoOperatorKey || !timingSafeEqual(hash(key), hash(options.demoOperatorKey))) throw new ApiError(403, 'FORBIDDEN', 'Local demo operator access is required.');
  }
  function demoState(): DemoState {
    const states = service.demoStates();
    return { clock: clock.read(), settings: demoSettings(db), audit: demoAudit(db),
      support: db.prepare(`SELECT r.id,r.booking_id AS bookingId,r.channel,r.state,b.version AS bookingVersion,
          EXISTS (SELECT 1 FROM domain_events e WHERE e.booking_id = b.id AND e.aggregate_version = b.version
            AND e.type = 'original_professional_requested' AND json_extract(e.payload,'$.supportId') = r.id) AS canRestore
        FROM support_requests r JOIN bookings b ON b.id = r.booking_id
        WHERE r.simulated = 1 AND r.state IN ('queued','callback_requested','connected') ORDER BY r.rowid`).all() as unknown as DemoState['support'],
      failInboxDelivery: !!db.prepare('SELECT fail_inbox_delivery FROM reliability_settings WHERE singleton = 1').get()!.fail_inbox_delivery,
      appointments: db.prepare(`SELECT id,scheduled_start_at AS startAt,lifecycle FROM bookings
        WHERE lifecycle IN ('pending_provider','confirmed','needs_recovery','in_service') ORDER BY scheduled_start_at`).all().map((row) => ({
          id: String(row.id), startAt: String(row.startAt), lifecycle: String(row.lifecycle), reliability: states.find((state) => state.bookingId === row.id) ?? null,
        })) };
  }
  return async (request: IncomingMessage, response: ServerResponse, path: string): Promise<boolean> => {
    if (path === '/api/clock') {
      method(request, 'GET'); auth.requireSession(request); json(response, 200, clock.read()); return true;
    }
    if (path === '/api/notifications') {
      method(request, 'GET'); const session = auth.requireSession(request);
      json(response, 200, { notifications: service.inbox(session.user) }); return true;
    }
    const read = /^\/api\/notifications\/([^/]+)\/read$/.exec(path);
    if (read) {
      method(request, 'POST'); const session = auth.requireSession(request); auth.checkMutation(request, session);
      json(response, 200, service.readNotification(session.user, read[1]!, await readJson(request))); return true;
    }
    const detail = /^\/api\/(bookings|professional\/appointments)\/([^/]+)\/reliability$/.exec(path);
    if (detail) {
      method(request, 'GET'); const session = auth.requireSession(request, detail[1] === 'bookings' ? 'customer' : 'professional');
      json(response, 200, service.getState(session.user, detail[2]!)); return true;
    }
    if (path === '/api/professional/check-ins') {
      method(request, 'GET'); const session = auth.requireSession(request, 'professional');
      json(response, 200, { checkIns: service.providerStates(session.user) }); return true;
    }
    const checkIn = /^\/api\/assignments\/([^/]+)\/check-in$/.exec(path);
    if (checkIn) {
      method(request, 'POST'); const session = auth.requireSession(request, 'professional'); auth.checkMutation(request, session);
      json(response, 200, service.respond(session.user, checkIn[1]!, await readJson(request))); return true;
    }
    if (!path.startsWith('/api/demo/')) return false;
    operator(request);
    if (path === '/api/demo/state') { method(request, 'GET'); json(response, 200, demoState()); return true; }
    method(request, 'POST'); auth.checkMutation(request);
    const body = await readJson(request);
    const support = /^\/api\/demo\/support\/([^/]+)$/.exec(path);
    if (support) {
      handleSupport(db, support[1]!, body);
      json(response, 200, { ok: true }); return true;
    }
    if (path === '/api/demo/reset' || path === '/api/demo/scenario') {
      const result = transaction(db, () => idempotent(db, 'demo-operator', path, body, clock.read().nowAt, () => {
        if (path === '/api/demo/reset') {
          resetDemo(db, clock, body);
          service.ensureCycles();
        } else {
          changeScenario(db, clock, body);
          replacements.refreshInTransaction();
        }
        return { ok: true, generation: demoSettings(db).generation };
      }));
      json(response, 200, result); return true;
    }
    if (path === '/api/demo/clock/advance') {
      const result = transaction(db, () => idempotent(db, 'demo-operator', 'advance-clock', body, clock.read().nowAt, () => {
        const start = clock.now();
        const target = typeof body.targetAt === 'string' ? Date.parse(body.targetAt) : start + Number(body.minutes) * 60_000;
        if ((body.targetAt === undefined && (!Number.isInteger(body.minutes) || Number(body.minutes) < 0 || Number(body.minutes) > 1440)) ||
          !Number.isFinite(target) || target < start || target > start + 14 * 86400_000 ||
          (body.jump !== undefined && typeof body.jump !== 'boolean')) throw new ApiError(400, 'INVALID_INPUT', 'Select a future checkpoint within 14 days, or advance by 0 to 1440 whole minutes.');
        if (body.expectedClockVersion !== clock.read().version) throw new ApiError(409, 'VERSION_CONFLICT', 'The shared clock changed. Refresh the operator panel.');
        advanceClock(db, clock, target, body.jump === true, service.tickInTransaction);
        seedBookableAvailability(db);
        extendReplacementPool(db, clock);
        replacements.refreshInTransaction();
        const state = clock.read();
        db.prepare("INSERT INTO domain_events VALUES (?, NULL, ?, 'demo_operator', 'local-demo-operator', NULL, 'demo_clock_advanced', ?, ?)")
          .run(randomUUID(), state.version, state.nowAt, JSON.stringify({ minutes: (target - start) / 60_000, jump: !!body.jump }));
        return state;
      }));
      json(response, 200, result); return true;
    }
    const call = /^\/api\/demo\/calls\/([^/]+)\/outcome$/.exec(path);
    if (call) { json(response, 200, service.overrideCall(call[1]!, body)); return true; }
    const operatorResponse = /^\/api\/demo\/assignments\/([^/]+)\/check-in$/.exec(path);
    if (operatorResponse) { json(response, 200, service.respond(null, operatorResponse[1]!, body, true)); return true; }
    if (path === '/api/demo/inbox-failure') {
      const result = transaction(db, () => idempotent(db, 'demo-operator', 'inbox-failure', body, clock.read().nowAt, () => {
        if (typeof body.enabled !== 'boolean') throw new ApiError(400, 'INVALID_INPUT', 'Choose whether inbox delivery fails.');
        db.prepare('UPDATE reliability_settings SET fail_inbox_delivery = ? WHERE singleton = 1').run(body.enabled ? 1 : 0);
        if (!body.enabled) {
          db.prepare("UPDATE notification_outbox SET next_attempt_at = ? WHERE state = 'failed'").run(clock.read().nowAt);
          service.deliver(clock.read().nowAt);
        }
        auditOperator(db, clock, 'demo_inbox_changed', body.enabled ? 'Simulating failed inbox delivery.' : 'Retried pending inbox deliveries.');
        return { ok: true };
      }));
      json(response, 200, result); return true;
    }
    throw new ApiError(404, 'NOT_FOUND', 'Endpoint not available.');
  };
}
