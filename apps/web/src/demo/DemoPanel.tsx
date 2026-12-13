import { useCallback, useEffect, useState } from 'react';
import type { DemoState } from '../../../../packages/contracts/dist/index.js';
import { bookingTime } from '../components/BookingCard';
import { ReplacementOffers } from './ReplacementOffers';
import { DemoServiceProgress } from './DemoServiceProgress';

export function DemoPanel() {
  const [inputKey, setInputKey] = useState('');
  const [key, setKey] = useState('');
  const [state, setState] = useState<DemoState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [jump, setJump] = useState(false);
  const [minutes, setMinutes] = useState(1);
  const [operatorReason, setOperatorReason] = useState('Professional supplied this arrival response during the simulated call.');
  const request = useCallback(async <T,>(path: string, body?: Record<string, unknown>): Promise<T> => {
    const response = await fetch(`/api/demo/${path}`, { credentials: 'same-origin', method: body ? 'POST' : 'GET',
      headers: { 'X-Demo-Key': key, ...(body ? { 'Content-Type': 'application/json', 'X-UC-Request': '1' } : {}) },
      ...(body ? { body: JSON.stringify({ ...body, idempotencyKey: crypto.randomUUID() }) } : {}) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message ?? 'Demo controls are unavailable.');
    return result as T;
  }, [key]);
  const refresh = useCallback(async () => {
    try { setState(await request<DemoState>('state')); setError(null); }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not load operator state.'); }
  }, [request]);
  useEffect(() => {
    if (!key) return;
    void refresh(); const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, [key, refresh]);
  async function action(path: string, body: Record<string, unknown>) {
    setBusy(true); setError(null);
    try { await request(path, body); await refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not apply the demo action.'); }
    finally { setBusy(false); }
  }
  const selected = state?.appointments.find((item) => item.id === selectedId) ?? state?.appointments[0];
  const checkIn = selected?.reliability;
  return <main id="main" className="demo-page"><a href="/">Return to app</a><h1>Local demonstration controls</h1>
    <p>Simulated human calls only. These controls change the shared backend clock and appointment records for all sessions.</p>
    {!key && <form className="demo-login" onSubmit={(event) => { event.preventDefault(); setKey(inputKey); }}><label htmlFor="demo-key">Operator key</label><input id="demo-key" type="password" required autoComplete="off" value={inputKey} onChange={(event) => setInputKey(event.target.value)} /><button className="button primary">Open controls</button><p>Enable DEMO_MODE and use the local operator key from your configuration.</p></form>}
    {error && <p role="alert">{error}</p>}
    {key && <div className="inline-actions"><button className="button secondary" onClick={() => void refresh()} disabled={busy}>Refresh operator state</button><button className="button secondary" onClick={() => { setKey(''); setInputKey(''); setState(null); setError(null); }}>Lock controls</button></div>}
    {state && <>
      <ReplacementOffers operatorKey={key} bookingId={selected?.id} />
      <DemoServiceProgress operatorKey={key} bookingId={selected?.id} />
      <section className="reliability-card"><h2>Shared clock</h2><p><strong>{bookingTime(state.clock.nowAt)} IST</strong> · {state.clock.mode === 'controlled' ? 'Controlled time (paused between advances)' : 'Wall time'}</p>
        <p>Normal advances play every minute. A jump reconciles overdue jobs at the new time and starts missed calls there.</p>
        <form className="clock-controls" onSubmit={(event) => { event.preventDefault(); void action('clock/advance', { minutes, jump, expectedClockVersion: state.clock.version }); }}>
          <label htmlFor="advance-minutes">Minutes forward</label><input id="advance-minutes" type="number" required min={0} max={1440} step={1} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} />
          <label className="checkbox-label"><input type="checkbox" checked={jump} onChange={(event) => setJump(event.target.checked)} />Jump directly (simulate downtime)</label>
          <button className="button primary" disabled={busy}>Advance shared clock</button>
        </form>
        <button className="button secondary" disabled={busy} onClick={() => void action('clock/advance', { minutes: 0, expectedClockVersion: state.clock.version })}>Freeze at current time</button>
      </section>
      <section className="reliability-card"><h2>Appointment timeline</h2><label htmlFor="scenario-appointment">Appointment</label><select id="scenario-appointment" value={selected?.id ?? ''} onChange={(event) => setSelectedId(event.target.value)}>{state.appointments.map((item) => <option key={item.id} value={item.id}>{item.id} · {bookingTime(item.startAt)} IST</option>)}</select>
        {selected && <><p>Start: {bookingTime(selected.startAt)} IST · {selected.lifecycle}</p><div className="checkpoint-buttons">{[60,50,45,40,38,36,35,15,-15].map((offset) => {
          const targetAt = new Date(Date.parse(selected.startAt) - offset * 60_000).toISOString();
          return <button key={offset} className="button secondary compact" disabled={busy || targetAt <= state.clock.nowAt} onClick={() => void action('clock/advance', { targetAt, jump, expectedClockVersion: state.clock.version })}>{offset > 0 ? `S − ${offset} min` : 'S + 15 min'}</button>;
        })}</div></>}
        {checkIn && <><p>Status: {checkIn.status}{checkIn.required ? ' · Response required' : ''}{checkIn.followUpRequired ? ' · Human follow-up required' : ''}</p><p>Replacement search: {checkIn.searchState ?? 'Not opened'}. Use the replacement offer cards above to act as an eligible demo professional.</p>
          <ol className="demo-stages">{checkIn.stages.map((stage) => <li key={stage.stage}><strong>{stage.stage.replaceAll('_',' ')}</strong> · {bookingTime(stage.dueAt)} IST · {stage.state}{stage.executedAt && <> · Executed {bookingTime(stage.executedAt)} IST</>}</li>)}</ol>
          <h3>Simulated human calls</h3>{!checkIn.calls.length && <p>No simulated calls have started.</p>}
          {checkIn.calls.map((call) => <article className="demo-call" key={call.id}><p>Simulated human call {call.sequence}: <strong>{call.outcome}</strong>{call.stale ? ' · Stale' : ''}</p><p>Scheduled {bookingTime(call.scheduledAt)} IST{call.startedAt ? ` · Started ${bookingTime(call.startedAt)} IST` : ' · Not started'}</p>
            {['scheduled','ringing'].includes(call.outcome) && <div className="inline-actions">{['unanswered','answered','busy','failed'].map((outcome) => <button className="button secondary compact" key={outcome} disabled={busy} onClick={() => void action(`calls/${call.id}/outcome`, { outcome })}>{outcome}</button>)}</div>}
          </article>)}
          {checkIn.followUpRequired && <div className="operator-response"><h3>Record the professional’s explicit response</h3><label htmlFor="operator-reason">Audit reason</label><textarea id="operator-reason" minLength={5} maxLength={300} value={operatorReason} onChange={(event) => setOperatorReason(event.target.value)} />
            <button className="button primary" disabled={busy || checkIn.assignmentState !== 'accepted'} onClick={() => void action(`assignments/${checkIn.assignmentId}/check-in`, { response: 'on_time', expectedBookingVersion: checkIn.bookingVersion, expectedAssignmentVersion: checkIn.assignmentVersion, operatorReason })}>Record confirmed on-time arrival</button>
            <p>For a revised ETA or cancellation, use the professional’s appointment screen. Call answered alone leaves arrival unresolved.</p>
          </div>}
        </>}
      </section>
      <section className="reliability-card"><h2>Inbox delivery failure</h2><p>Check-in remains visible on the professional dashboard while delivery retries independently.</p><button className="button secondary" disabled={busy} onClick={() => void action('inbox-failure', { enabled: !state.failInboxDelivery })}>{state.failInboxDelivery ? 'Restore inbox delivery' : 'Simulate inbox delivery failure'}</button></section>
    </>}
  </main>;
}
