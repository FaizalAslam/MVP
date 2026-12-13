import type { CallOutcome } from './index.js';

export interface SharedClock {
  mode: 'wall' | 'controlled'; nowAt: string; version: number; timeZone: 'Asia/Kolkata';
}
export interface InboxItem {
  id: string; bookingId: string; type: string; message: string; createdAt: string;
  deliveryState: 'queued' | 'inbox_delivered' | 'failed'; readAt: string | null;
}
export interface CheckInState {
  bookingId: string; bookingVersion: number; assignmentId: string; assignmentVersion: number;
  scheduleRevision: number; startAt: string; etaAt: string | null; etaRevision: number;
  professionalName: string; assignmentState: string; replacementActor: boolean;
  status: 'not_requested' | 'pending' | 'on_time' | 'delayed' | 'closed';
  required: boolean; responseAt: string | null; followUpRequired: boolean;
  searchState: string | null; clock: SharedClock;
  etaConsentAccepted: boolean;
  stages: { stage: string; dueAt: string; state: string; executedAt: string | null }[];
  calls: { id: string; sequence: number; scheduledAt: string; startedAt: string | null;
    endedAt: string | null; plannedOutcome: string; outcome: CallOutcome; simulated: true; stale: boolean }[];
}
export interface DemoState {
  clock: SharedClock; failInboxDelivery: boolean;
  settings: {
    version: number; generation: number; noSlots: boolean; pauseUpdates: boolean; nextOutcome: string;
    supportAvailable: boolean; failedDeliveries: number;
    candidates: { id: string; name: string; scenario: string }[];
  };
  audit: { id: string; bookingId: string | null; type: string; occurredAt: string; actor: string; actorId: string | null;
    simulatedActorId: string | null; version: number; note: string | null }[];
  support: { id: string; bookingId: string; channel: string; state: string; canRestore: number; bookingVersion: number }[];
  appointments: { id: string; startAt: string; lifecycle: string; reliability: CheckInState | null }[];
}
