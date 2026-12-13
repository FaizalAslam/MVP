import { useRef, useState } from 'react';
import type { CheckInState } from '../../../../packages/contracts/dist/index.js';
import { useSession } from '../app/SessionProvider';
import { api } from '../api/client';
import { useResource } from '../api/useResource';
import { refreshResources } from '../api/liveUpdates';
import { bookingTime } from '../components/BookingCard';
import { ReliabilityDialog } from '../components/ReliabilityDialog';

export const indiaInput = (value: string) => new Date(Date.parse(value) + 330 * 60_000).toISOString().slice(0, 16);
const statusLabel: Record<CheckInState['status'], string> = { not_requested: 'Arrival check-in has not been requested yet', pending: 'Arrival is not confirmed', on_time: 'Confirmed on time', delayed: 'Delay reported', closed: 'Check-in closed' };
export function CheckInCard({ bookingId, professional = false }: { bookingId: string; professional?: boolean }) {
  const { csrfToken } = useSession();
  const { data, error, retry } = useResource<CheckInState>(`/api/${professional ? 'professional/appointments' : 'bookings'}/${encodeURIComponent(bookingId)}/reliability`, true);
  const [dialog, setDialog] = useState<'on_time' | 'delayed' | 'cannot_attend' | null>(null);
  const [eta, setEta] = useState('');
  const [reason, setReason] = useState('');
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const request = useRef({ input: '', key: '' });
  if (!data) return <section className="reliability-card"><p role={error ? 'alert' : 'status'}>{error ?? 'Loading arrival check-in…'}</p>{error && <button className="button secondary" onClick={retry}>Refresh check-in</button>}</section>;
  const state = data;
  async function submit() {
    if (!dialog) return;
    setBusy(true); setFailure(null); setMessage(null);
    const body = { response: dialog, expectedBookingVersion: state.bookingVersion, expectedAssignmentVersion: state.assignmentVersion,
      ...(dialog === 'delayed' ? { etaAt: eta ? new Date(`${eta}:00+05:30`).toISOString() : null } : {}),
      ...(dialog === 'cannot_attend' ? { reasonCode: reason, explanation } : {}) };
    const input = JSON.stringify(body);
    if (request.current.input !== input) request.current = { input, key: crypto.randomUUID() };
    try {
      const result = await api<{ customerUpdate: string }>(`/api/assignments/${encodeURIComponent(state.assignmentId)}/check-in`, { method: 'POST', csrf: csrfToken, body: { ...body, idempotencyKey: request.current.key } });
      setDialog(null); setMessage(result.customerUpdate === 'inbox_delivered' ? 'Your update was recorded and delivered to the customer’s in-app inbox.' : 'Your update was recorded. Customer inbox delivery is pending and will be retried.');
      refreshResources(); retry();
    } catch (error) { setFailure(error instanceof Error ? error.message : 'Could not save the arrival update.'); retry(); }
    finally { setBusy(false); }
  }
  return <section className={`reliability-card${state.required ? ' check-in-required' : ''}`} aria-label="Arrival check-in">
    <div className="reliability-title"><h2>Arrival check-in</h2><strong>{state.required ? 'Response required' : statusLabel[state.status]}</strong></div>
    <p>Appointment: {bookingTime(state.startAt)} IST</p>
    <p>{professional ? 'Confirm your arrival separately from accepting the request.' : `${state.professionalName}: ${statusLabel[state.status].toLowerCase()}.`}</p>
    {state.etaAt && <p><strong>{state.status === 'delayed' ? 'Revised arrival' : 'Confirmed arrival'}: {bookingTime(state.etaAt)} IST</strong></p>}
    {state.status === 'delayed' && <p>{state.etaConsentAccepted ? 'The customer agreed to this current ETA. Any further ETA change requires fresh agreement.' : 'The original appointment time has not changed. Customer agreement to this ETA has not been recorded.'}</p>}
    {professional && state.required && <p>Respond before accepting unrelated additional work. You can still resolve the request requiring this check-in.</p>}
    {state.followUpRequired && <p role="status">Human follow-up is required. An answered, busy or failed call does not confirm arrival.</p>}
    {state.searchState && <p role="status">Replacement search: {state.searchState}. {state.searchState === 'open' && 'No replacement is confirmed.'}</p>}
    {professional && state.assignmentState === 'accepted' && state.status !== 'closed' && <div className="inline-actions">
      <button className="button primary" onClick={() => { setFailure(null); setDialog('on_time'); }}>I’ll arrive on time</button>
      <button className="button secondary" onClick={() => { setFailure(null); setEta(indiaInput(state.etaAt ?? new Date(Math.max(Date.parse(state.startAt), Date.parse(state.clock.nowAt)) + 10 * 60_000).toISOString())); setDialog('delayed'); }}>I’m running late</button>
      <button className="button secondary" onClick={() => { setFailure(null); setDialog('cannot_attend'); }}>I can’t attend</button>
    </div>}
    {professional && state.assignmentState === 'offered' && <p>Accept this appointment request before sending an arrival response.</p>}
    <p className="reliability-note">First prompt 60 minutes before · Required at 50 · Reminder at 45 · Simulated calls from 40 minutes before.</p>
    {!!state.calls.length && <details className="call-record"><summary>Simulated human calls ({state.calls.length})</summary><p>No real calls were placed.</p><ol>{state.calls.map((call) => <li key={call.id}>Simulated human call {call.sequence}: <strong>{call.outcome}</strong>{call.startedAt ? ` · Started ${bookingTime(call.startedAt)} IST` : ' · Not started'}{call.stale ? ' · Stale assignment; no booking action' : ''}</li>)}</ol></details>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {dialog && <ReliabilityDialog title={dialog === 'on_time' ? 'Confirm arrival on time' : dialog === 'delayed' ? 'Report a delay' : 'Cancel your attendance'} close={() => setDialog(null)} busy={busy}>
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        {dialog === 'on_time' && <p>Confirm you will arrive for {bookingTime(state.startAt)} IST. This will stop unanswered check-in reminders.</p>}
        {dialog === 'delayed' && <><label htmlFor="arrival-eta">Expected arrival (India time)</label><input id="arrival-eta" type="datetime-local" required value={eta} onChange={(event) => setEta(event.target.value)} /><p>The customer will see your exact revised arrival and can decide how to proceed. The appointment itself is not rescheduled.</p></>}
        {dialog === 'cannot_attend' && <><label htmlFor="cancellation-reason">Reason</label><select id="cancellation-reason" required value={reason} onChange={(event) => setReason(event.target.value)}><option value="">Select a reason</option><option value="transport">Transport disruption</option><option value="emergency">Unexpected personal emergency</option><option value="overrun">Previous service overran</option><option value="equipment_issue">Equipment issue</option><option value="other">Other scheduling issue</option></select>{reason === 'other' && <><label htmlFor="cancellation-explanation">Explanation for the record</label><textarea id="cancellation-explanation" required minLength={5} maxLength={300} value={explanation} onChange={(event) => setExplanation(event.target.value)} /><p>Keep private contact and health details out of this explanation.</p></>}<p>The customer will receive a safe explanation of your cancellation. Their booking will remain open for recovery. No fee or refund is calculated.</p></>}
        {failure && <p role="alert">{failure}</p>}
        <button type="submit" className="button primary" disabled={busy}>{busy ? 'Recording…' : 'Confirm update'}</button>
      </form>
    </ReliabilityDialog>}
  </section>;
}

export function RequiredCheckIns() {
  const { data, error } = useResource<{ checkIns: CheckInState[] }>('/api/professional/check-ins', true);
  const required = data?.checkIns.filter((state) => state.required) ?? [];
  if (error) return <p role="alert">Check-in status is unavailable. Open the appointment to refresh it.</p>;
  if (!required.length) return null;
  return <aside className="reliability-card check-in-required" aria-label="Required arrival responses"><h2>Arrival response required</h2><p>Resolve these check-ins before accepting additional work.</p>{required.map((state) => <a key={state.assignmentId} className="button secondary" href={`/professional/appointments/${encodeURIComponent(state.bookingId)}`}>{bookingTime(state.startAt)} IST — Open check-in</a>)}</aside>;
}
