import { useState } from 'react';
import type { CheckInState, DemoState } from '../../../../packages/contracts/dist/index.js';
import { bookingTime } from '../components/BookingCard';
import { ReliabilityDialog } from '../components/ReliabilityDialog';
import { indiaInput } from '../provider/CheckInCard';

type Action = (path: string, body: Record<string, unknown>) => Promise<boolean>;
interface Controls { state: DemoState; action: Action; busy: boolean }

export function ScenarioControls({ state, action, busy }: Controls) {
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  const settings = state.settings;
  const change = async (setting: string, value: boolean | string, providerId?: string) => {
    setMessage('');
    if (await action('scenario', { setting, value, providerId, expectedVersion: settings.version })) {
      setMessage(setting === 'staleSlots' ? 'Slot versions changed. Submit a previously selected slot to see the conflict.' : 'Scenario updated.');
    }
  };
  return <section className="reliability-card" id="scenarios">
    <div className="reliability-title"><h2>Scenario controls</h2><button className="button secondary" disabled={busy} onClick={() => setConfirm(true)}>Reset demo</button></div>
    <p>These settings apply to all sessions. Changes to availability leave existing reservations in place.</p>
    <div className="scenario-fields">
      <label>Next simulated call<select disabled={busy} value={settings.nextOutcome} onChange={event => void change('nextOutcome', event.target.value)}>
        <option value="unanswered">Unanswered (default)</option><option value="answered">Answered</option><option value="busy">Busy</option><option value="failed">Failed</option>
      </select></label>
      {settings.candidates.map(candidate => <label key={candidate.id}>{candidate.name}<select disabled={busy} value={candidate.scenario} onChange={event => void change('candidate', event.target.value, candidate.id)}>
        <option value="normal">Normal availability</option><option value="busy">Busy</option><option value="out_of_area">Out of area</option><option value="late_16">Arrival at S + 16 min</option>
      </select></label>)}
    </div>
    <div className="scenario-switches">
      <label className="checkbox-label"><input type="checkbox" disabled={busy} checked={settings.noSlots} onChange={event => void change('noSlots', event.target.checked)} />No slots available</label>
      <label className="checkbox-label"><input type="checkbox" disabled={busy} checked={!settings.supportAvailable} onChange={event => void change('supportAvailable', !event.target.checked)} />Support unavailable</label>
      <label className="checkbox-label"><input type="checkbox" disabled={busy} checked={settings.pauseUpdates} onChange={event => void change('pauseUpdates', event.target.checked)} />Disconnect live updates</label>
    </div>
    <div className="inline-actions">
      <button className="button secondary" disabled={busy} onClick={() => void change('staleSlots', true)}>Invalidate displayed slots</button>
      <button className="button secondary" disabled={busy} onClick={() => void action('inbox-failure', { enabled: !state.failInboxDelivery })}>{state.failInboxDelivery ? 'Restore inbox delivery' : 'Simulate inbox delivery failure'}</button>
    </div>
    <p>{settings.failedDeliveries} failed inbox deliveries. Restoring delivery retries them immediately. Disconnecting live updates leaves five-second polling available.</p>
    <p role="status">{message}</p>
    {confirm && <ReliabilityDialog title="Reset the demo appointments?" close={() => setConfirm(false)} busy={busy}>
      <p>This replaces all bookings and activity for the seeded repeat customer, including bookings you added to that account. Other customers keep their bookings. Signed-in sessions will refresh.</p>
      <p>The shared clock will pause at 1 pm IST with a 3 pm appointment. Failure simulations will be cleared.</p>
      <button className="button danger" disabled={busy} onClick={async () => {
        const done = await action('reset', { confirmed: true, generation: settings.generation, expectedClockVersion: state.clock.version });
        setConfirm(false);
        setMessage(done ? 'Demo reset. Select demo-upcoming for the 3 pm appointment.' : '');
      }}>Confirm reset</button>
    </ReliabilityDialog>}
  </section>;
}

export function OperatorResponse({ checkIn, action, busy }: { checkIn: CheckInState; action: Action; busy: boolean }) {
  const [reason, setReason] = useState('');
  const [response, setResponse] = useState('on_time');
  const [eta, setEta] = useState(() => indiaInput(new Date(Math.max(Date.parse(checkIn.startAt), Date.parse(checkIn.clock.nowAt)) + 10 * 60000).toISOString()));
  const [code, setCode] = useState('');
  if (!checkIn.followUpRequired && !checkIn.replacementActor) return null;
  if (checkIn.assignmentState !== 'accepted') return <p>Accept the request before recording a response. Answering a call alone leaves arrival unresolved.</p>;
  if (checkIn.status === 'closed') return null;
  return <form className="operator-response" onSubmit={async event => {
    event.preventDefault();
    if (await action(`assignments/${checkIn.assignmentId}/check-in`, {
      response, operatorReason: reason, expectedBookingVersion: checkIn.bookingVersion, expectedAssignmentVersion: checkIn.assignmentVersion,
      ...(response === 'delayed' ? { etaAt: new Date(`${eta}:00+05:30`).toISOString() } : {}),
      ...(response === 'cannot_attend' ? { reasonCode: code } : {}),
    })) setReason('');
  }}>
    <h3>Record a response for {checkIn.professionalName}</h3>
    <label>Professional’s response<select value={response} onChange={event => setResponse(event.target.value)}>
      <option value="on_time">On time</option><option value="delayed">Running late</option><option value="cannot_attend">Cannot attend</option>
    </select></label>
    {response === 'delayed' && <label>Revised arrival (IST)<input type="datetime-local" required value={eta} onChange={event => setEta(event.target.value)} /></label>}
    {response === 'cannot_attend' && <label>Cancellation reason<select value={code} required onChange={event => setCode(event.target.value)}>
      <option value="">Choose a reason</option><option value="transport">Transport disruption</option><option value="equipment_issue">Equipment issue</option><option value="emergency">Emergency</option><option value="overrun">Previous service overran</option>
    </select></label>}
    <label>Audit reason<textarea required minLength={5} maxLength={300} value={reason} placeholder="Describe the simulated follow-up without personal details" onChange={event => setReason(event.target.value)} /></label>
    <button className="button primary" disabled={busy}>Record professional response</button>
  </form>;
}

export function OperatorHistory({ state, action, busy }: Controls) {
  return <>
    <section className="reliability-card" id="support"><h2>Simulated human support</h2>
      <p>No real call or chat starts. Only a customer can request a return to their original professional.</p>
      {!state.support.length && <p>No open requests.</p>}
      {state.support.map(request => {
        const update = (choice: string) => action(`support/${request.id}`, { action: choice, expectedVersion: request.bookingVersion });
        return <article className="demo-call" key={request.id}>
          <strong>{request.bookingId} · {request.channel.replaceAll('_', ' ')} · {request.state === 'connected' ? 'Demo connection' : request.state.replaceAll('_', ' ')}</strong>
          <div className="inline-actions">
            {request.canRestore ? <button className="button primary" disabled={busy} onClick={() => void update('reassign')}>Restore original professional as requested</button>
              : request.state !== 'connected' && <button className="button secondary" disabled={busy} onClick={() => void update('connect')}>Simulate connection</button>}
            <button className="button secondary" disabled={busy} onClick={() => void update('close')}>Close request</button>
          </div>
        </article>;
      })}
    </section>
    <section className="reliability-card" id="audit"><h2>Audit trail</h2><p>Latest 150 events across appointments, newest first. All times are in IST.</p>
      <ol className="demo-audit">{state.audit.map(item => <li key={item.id}>
        <strong>{item.type.replaceAll('_',' ')}</strong><span>{bookingTime(item.occurredAt)} · {item.bookingId ?? 'Shared demo'} · v{item.version}</span>
        <small>{item.actorId ?? item.actor}{item.simulatedActorId && ` acting as ${item.simulatedActorId}`}</small>
        {item.note && <p>{item.note}</p>}
      </li>)}</ol>
    </section>
  </>;
}
