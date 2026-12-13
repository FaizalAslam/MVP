import { useState } from 'react';
import type { BookingDetail } from '../../../../packages/contracts/dist/index.js';
import { useSession } from '../app/SessionProvider';
import { useBookingCommand } from '../api/useBookingCommand';
import { ReliabilityDialog } from '../components/ReliabilityDialog';
import { bookingTime } from '../components/BookingCard';

export function ArrivalDecision({ booking, onChanged, help }: { booking: BookingDetail; onChanged: () => void; help: () => void }) {
  const { csrfToken } = useSession();
  const command = useBookingCommand(onChanged);
  const [snapshot, setSnapshot] = useState<BookingDetail | null>(null);
  const assignment = booking.assignment;
  if (!assignment || assignment.id !== booking.activeAssignmentId || !assignment.arrivalReportedAt || !['confirmed','needs_recovery'].includes(booking.lifecycle)) return null;
  return <section className="arrival-decision" aria-labelledby="arrival-title"><h2 id="arrival-title">Your professional has marked arrival</h2>
    <p><strong>{assignment.professionalName}</strong> reported arrival at {bookingTime(assignment.arrivalReportedAt)} IST. This demo report is not verified location.</p>
    <p>Would you like to start the service now or choose another available time? Arrival alone does not start the service.</p>
    <div className="inline-actions"><button className="button primary" onClick={() => { command.clear(); setSnapshot(booking); }}>Start service now</button><a className="button secondary" href="#recovery-options">Choose another time below</a><button className="button secondary" onClick={help}>Human help</button></div>
    {snapshot && <ReliabilityDialog title="Start service with this professional?" close={() => setSnapshot(null)} busy={command.busy}><p>You are authorising {snapshot.assignment?.professionalName} to start this AC service now. The originally booked time remains in history.</p>{command.error && <p className="form-error" role="alert">{command.error}</p>}<button className="button primary" disabled={command.busy} onClick={async () => {
      if (await command.run(`/api/bookings/${snapshot.id}/start`, { expectedVersion: snapshot.version, scheduleRevision: snapshot.scheduleRevision, assignmentId: snapshot.activeAssignmentId, assignmentVersion: snapshot.assignment?.version, etaRevision: snapshot.assignment?.etaRevision, confirmed: true }, csrfToken)) setSnapshot(null);
    }}>{command.busy ? 'Starting…' : 'Confirm start service'}</button></ReliabilityDialog>}
  </section>;
}
