import { useState } from 'react';
import type { BookingDetail } from '../../../../packages/contracts/dist/index.js';
import { useSession } from '../app/SessionProvider';
import { useBookingCommand } from '../api/useBookingCommand';
import { ReliabilityDialog } from '../components/ReliabilityDialog';
import { bookingTime } from '../components/BookingCard';

export function ServiceProgress({ booking, onChanged }: { booking: BookingDetail; onChanged: () => void }) {
  const { csrfToken } = useSession();
  const command = useBookingCommand(onChanged);
  const [confirmation, setConfirmation] = useState<{ booking: BookingDetail; action: 'arrived' | 'complete' } | null>(null);
  const assignment = booking.assignment;
  if (!assignment || assignment.id !== booking.activeAssignmentId || assignment.state !== 'accepted') return null;
  const waiting = booking.decisions.some((item) => ['wait_for_eta','keep_open_eta_unknown'].includes(item.type) && item.assignmentId === assignment.id && item.scheduleRevision === booking.scheduleRevision && item.etaRevision === assignment.etaRevision);
  return <section className="detail-section service-progress"><h2>Service progress</h2>
    <p>{booking.lifecycle === 'in_service' ? 'The customer confirmed: start service now.' : assignment.arrivalReportedAt ? 'Arrival is recorded. Waiting for the customer to start service.' : 'Mark arrival when you reach the customer. The customer must approve service start.'}</p>
    <p className="field-hint">This is a demo report. No GPS or physical presence is verified.</p>
    {booking.lifecycle !== 'in_service' && <p className="consent-state">{waiting ? assignment.etaAt ? `Customer agreed to wait for ${bookingTime(assignment.etaAt)} IST.` : 'Customer kept the appointment open with an unknown arrival time.' : 'No waiting agreement for the current assignment and arrival estimate.'}</p>}
    {booking.lifecycle === 'in_service' ? <button className="button primary" onClick={() => { command.clear(); setConfirmation({ booking, action: 'complete' }); }}>Mark service complete</button> : !assignment.arrivalReportedAt && <button className="button primary" onClick={() => { command.clear(); setConfirmation({ booking, action: 'arrived' }); }}>Mark arrived</button>}
    {confirmation && <ReliabilityDialog title={confirmation.action === 'arrived' ? 'Confirm reported arrival' : 'Complete this service?'} close={() => setConfirmation(null)} busy={command.busy}><p>{confirmation.action === 'arrived' ? 'The customer will be asked whether to start service. This action only records your reported arrival.' : 'Only mark completed after finishing the customer-approved service.'}</p>{command.error && <p className="form-error" role="alert">{command.error}</p>}<button className="button primary" disabled={command.busy} onClick={async () => {
      const saved = confirmation.booking;
      if (await command.run(`/api/assignments/${saved.activeAssignmentId}/${confirmation.action}`, { expectedVersion: saved.version, scheduleRevision: saved.scheduleRevision, assignmentVersion: saved.assignment?.version }, csrfToken)) setConfirmation(null);
    }}>{command.busy ? 'Saving…' : confirmation.action === 'arrived' ? 'Confirm arrival report' : 'Confirm service completed'}</button></ReliabilityDialog>}
  </section>;
}
