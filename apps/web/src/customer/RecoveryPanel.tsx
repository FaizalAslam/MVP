import { useState } from 'react';
import type { AlternativesResponse, BookingDetail, AvailableSlot } from '../../../../packages/contracts/dist/index.js';
import { useSession } from '../app/SessionProvider';
import { useResource } from '../api/useResource';
import { useBookingCommand } from '../api/useBookingCommand';
import { bookingTime } from '../components/BookingCard';
import { ReliabilityDialog } from '../components/ReliabilityDialog';
import { LoadState } from '../components/LoadState';
import { money } from './BookingPanel';

export function RecoveryPanel({ booking, onChanged, help }: { booking: BookingDetail; onChanged: () => void; help: () => void }) {
  const { csrfToken } = useSession();
  const command = useBookingCommand(onChanged);
  const [dialog, setDialog] = useState<'reschedule' | 'cancel' | null>(null);
  const [snapshot, setSnapshot] = useState(booking);
  const assignment = booking.activeAssignmentId ? booking.assignment : null;
  const waiting = booking.decisions.find((item) => ['wait_for_eta','keep_open_eta_unknown'].includes(item.type) && item.assignmentId === (assignment?.id ?? null) && item.scheduleRevision === booking.scheduleRevision && item.etaRevision === (assignment?.etaRevision ?? null));
  if (!['pending_provider','confirmed','needs_recovery'].includes(booking.lifecycle)) return null;
  return <section className="recovery-panel" id="recovery-options" aria-labelledby="recovery-title"><h2 id="recovery-title">Your appointment choices</h2>
    {booking.lifecycle === 'needs_recovery' || assignment?.etaAt && assignment.etaAt > booking.startAt ? <p>We are sorry your appointment was disrupted. Choose what works for you. Thank you for your patience and support.</p> : <p>You can keep your appointment open, choose another available time, or cancel.</p>}
    <p><strong>Booked time:</strong> {bookingTime(booking.startAt)} IST</p>
    <p>{assignment?.arrivalReportedAt ? `Reported arrival: ${bookingTime(assignment.arrivalReportedAt)} IST` : assignment?.etaAt ? `Current arrival estimate: ${bookingTime(assignment.etaAt)} IST` : 'Arrival time is not confirmed.'}</p>
    {waiting ? <p className="consent-state" role="status">{assignment?.etaAt ? 'You agreed to wait for this arrival estimate.' : 'You kept the appointment open with an unknown arrival time.'}</p> : booking.decisions.some((item) => ['wait_for_eta','keep_open_eta_unknown'].includes(item.type)) && <p className="simulation-note">The assignment or arrival estimate changed. Your earlier waiting choice does not apply to this update.</p>}
    <div className="inline-actions">
      {!waiting && !assignment?.arrivalReportedAt && <button className="button primary" disabled={command.busy} onClick={() => void command.run(`/api/bookings/${booking.id}/wait`, { expectedVersion: booking.version, scheduleRevision: booking.scheduleRevision, assignmentId: assignment?.id ?? null, assignmentVersion: assignment?.version ?? null, etaRevision: assignment?.etaRevision ?? null, etaUnknown: !assignment?.etaAt }, csrfToken)}>{assignment?.etaAt ? `Wait until ${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(assignment.etaAt))} IST` : 'Keep appointment open; ETA unknown'}</button>}
      <button className="button secondary" disabled={command.busy} onClick={() => { setSnapshot(booking); command.clear(); setDialog('reschedule'); }}>Choose another time</button>
      <button className="button secondary" disabled={command.busy} onClick={() => { setSnapshot(booking); command.clear(); setDialog('cancel'); }}>Cancel appointment</button>
      <button className="button secondary" onClick={help}>Talk to a representative</button>
    </div>
    {command.error && !dialog && <p className="form-error" role="alert">{command.error}</p>}
    {dialog === 'reschedule' && <RescheduleDialog booking={snapshot} close={() => setDialog(null)} onChanged={onChanged} />}
    {dialog === 'cancel' && <ReliabilityDialog title="Cancel this appointment?" close={() => setDialog(null)} busy={command.busy}><p>Your booking will close and the professional will be informed. No cancellation fee, payment or refund is processed in this demo.</p><p>{bookingTime(snapshot.startAt)} IST</p>{command.error && <p className="form-error" role="alert">{command.error}</p>}<button className="button danger" disabled={command.busy} onClick={async () => { if (await command.run(`/api/bookings/${snapshot.id}/cancel`, { expectedVersion: snapshot.version, scheduleRevision: snapshot.scheduleRevision, confirmed: true }, csrfToken)) setDialog(null); }}>{command.busy ? 'Cancelling…' : 'Confirm cancellation'}</button></ReliabilityDialog>}
  </section>;
}

function RescheduleDialog({ booking, close, onChanged }: { booking: BookingDetail; close: () => void; onChanged: () => void }) {
  const { csrfToken } = useSession();
  const command = useBookingCommand(onChanged);
  const [limit, setLimit] = useState(3);
  const options = useResource<AlternativesResponse>(`/api/bookings/${booking.id}/alternatives?limit=${limit}`);
  const [selected, setSelected] = useState<{ slot: AvailableSlot & { date: string }; version: number } | null>(null);
  return <ReliabilityDialog title="Choose another appointment" close={close} busy={command.busy}>
    <p>Current appointment: {bookingTime(booking.startAt)} IST. The price remains {money(booking.priceMinor)}. A new request needs professional acceptance.</p>
    {options.loading || options.error ? <LoadState error={options.error} retry={options.retry} label="Checking shared availability." /> : options.data?.slots.length ? <fieldset className="alternative-options" disabled={command.busy}><legend>Closest available appointments</legend>{options.data.slots.map((slot) => <label key={slot.id}><input type="radio" name="alternative" checked={selected?.slot.id === slot.id} onChange={() => { command.clear(); setSelected({ slot, version: options.data!.bookingVersion }); }} /><span><strong>{bookingTime(slot.startAt)} IST</strong><small>{slot.professionalName} · {Math.round((Date.parse(slot.endAt) - Date.parse(slot.startAt)) / 60_000)} minutes</small></span></label>)}</fieldset> : <p>No alternative appointments are available right now. Try again or talk to a representative.</p>}
    {options.data && options.data.slots.length < options.data.total && limit < 60 && <button className="button secondary" disabled={command.busy} onClick={() => setLimit((count) => Math.min(60, count + 12))}>Show more times</button>}
    {command.error && <p className="form-error" role="alert">{command.error}</p>}
    <div className="inline-actions"><button className="button secondary" disabled={command.busy} onClick={() => { command.clear(); setSelected(null); options.retry(); }}>Refresh available times</button><button className="button primary" disabled={command.busy || !selected} onClick={async () => {
      if (!selected) return;
      if (await command.run(`/api/bookings/${booking.id}/reschedule`, { expectedVersion: selected.version, scheduleRevision: booking.scheduleRevision, date: selected.slot.date, slotId: selected.slot.id, slotVersion: selected.slot.version }, csrfToken)) close();
    }}>{command.busy ? 'Confirming…' : 'Confirm new appointment'}</button></div>
  </ReliabilityDialog>;
}
