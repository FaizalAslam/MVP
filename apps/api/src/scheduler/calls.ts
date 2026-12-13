import type { DatabaseSync } from 'node:sqlite';

/** Only invoked for a due, current attempt under the scheduler's write lock. */
export interface CallService {
  start(attempt: { id: string; planned_outcome: string }): string;
}

export function simulatedCalls(db: DatabaseSync): CallService {
  return {
    start(attempt) {
      const next = db.prepare('SELECT next_outcome FROM demo_scenarios').get()?.next_outcome;
      if (!next || next === 'unanswered') return attempt.planned_outcome;
      db.exec("UPDATE demo_scenarios SET next_outcome = 'unanswered', version = version + 1");
      return String(next);
    },
  };
}
