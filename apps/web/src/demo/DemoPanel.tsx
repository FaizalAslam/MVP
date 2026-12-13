import { useCallback, useEffect, useRef, useState } from 'react';
import type { DemoState } from '../../../../packages/contracts/dist/index.js';
import { bookingTime } from '../components/BookingCard';
import { ReplacementOffers } from './ReplacementOffers';
import { OperatorHistory, OperatorResponse, ScenarioControls } from './ScenarioControls';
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
  const latest = useRef(0);
  const attempt = useRef({ input: '', key: '' });
  const request = useCallback(async <T,>(path: string, body?: Record<string, unknown>): Promise<T> => {
    const response = await fetch(`/api/demo/${path}`, { credentials: 'same-origin', method: body ? 'POST' : 'GET',
      headers: { 'X-Demo-Key': key, ...(body ? { 'Content-Type': 'application/json', 'X-UC-Request': '1' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message ?? 'Demo controls are unavailable.');
    return result as T;
  }, [key]);
  const refresh = useCallback(async () => {
    const revision = ++latest.current;
    try {
      const data = await request<DemoState>('state');
      if (latest.current === revision) setState(data);
    }
    catch (error) { if (latest.current === revision) setError(error instanceof Error ? error.message : 'Could not load operator state.'); }
  }, [request]);
  useEffect(() => {
    if (!key) return;
    void refresh(); const timer = setInterval(() => void refresh(), 5000);
    return () => { ++latest.current; clearInterval(timer); };
  }, [key, refresh]);
  async function action(path: string, body: Record<string, unknown>) {
    const input = JSON.stringify([path, body]);
    if (attempt.current.input !== input) attempt.current = { input, key: crypto.randomUUID() };
    setBusy(true); setError(null);
    try {
      await request(path, { ...body, idempotencyKey: attempt.current.key });
      attempt.current.input = '';
      if (path === 'reset') setSelectedId('demo-upcoming');
      await refresh(); return true;
    }
    catch (error) {
      setError(error instanceof Error ? error.message : 'Could not apply the demo action.');
      await refresh(); return false;
    }
    finally { setBusy(false); }
  }
  const selected = state?.appointments.find((item) => item.id === selectedId) ?? state?.appointments[0];
  const checkIn = selected?.reliability;
  return <main id="main" className="demo-page"><a href="/">Return to app</a><h1>Local demonstration controls</h1>
    <p>Simulated human calls only. These controls change the shared backend clock and appointment records for all sessions.</p>
    {!key && <form className="demo-login" onSubmit={(event) => { event.preventDefault(); setKey(inputKey); }}><label htmlFor="demo-key">Operator key</label><input id="demo-key" type="password" required autoComplete="off" value={inputKey} onChange={(event) => setInputKey(event.target.value)} /><button className="button primary">Open controls</button><p>Enable DEMO_MODE and use the local operator key from your configuration.</p></form>}
    {error && <p className="operator-error" role="alert">{error} <button className="button secondary compact" onClick={() => setError(null)}>Dismiss</button></p>}
    {key && <div className="inline-actions"><button className="button secondary" onClick={() => { setError(null); void refresh(); }} disabled={busy}>Refresh operator state</button><button className="button secondary" disabled={busy} onClick={() => { ++latest.current; setKey(''); setInputKey(''); setState(null); setError(null); }}>Lock controls</button></div>}
    {state && <>
      <nav className="scenario-nav" aria-label="Operator tools"><a href="#timeline">Timeline</a><a href="#offers">Offers and service</a><a href="#scenarios">Scenarios and reset</a><a href="#support">Support</a><a href="#audit">Audit trail</a></nav>
      <section className="reliability-card"><h2>Shared clock</h2><p><strong>{bookingTime(state.clock.nowAt)} IST</strong> · {state.clock.mode === 'controlled' ? 'Controlled time (paused between advances)' : 'Wall time'}</p>
        <p>Normal advances run each scheduled step. A jump reconciles overdue jobs at the new time and starts missed calls there.</p>
        <form className="clock-controls" onSubmit={(event) => { event.preventDefault(); void action('clock/advance', { minutes, jump, expectedClockVersion: state.clock.version }); }}>
          <label htmlFor="advance-minutes">Minutes forward</label><input id="advance-minutes" type="number" required min={0} max={1440} step={1} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} />
          <label className="checkbox-label"><input type="checkbox" checked={jump} onChange={(event) => setJump(event.target.checked)} />Jump directly (simulate downtime)</label>
          <button className="button primary" disabled={busy}>Advance shared clock</button>
        </form>
        <button className="button secondary" disabled={busy} onClick={() => void action('clock/advance', { minutes: 0, expectedClockVersion: state.clock.version })}>Freeze at current time</button>
      </section>
      <section id="timeline" className="reliability-card"><h2>Appointment timeline</h2><label htmlFor="scenario-appointment">Appointment</label><select id="scenario-appointment" value={selected?.id ?? ''} onChange={(event) => setSelectedId(event.target.value)}>{state.appointments.map((item) => <option key={item.id} value={item.id}>{item.id} · {bookingTime(item.startAt)} IST</option>)}</select>
        {selected && <><p>Start: {bookingTime(selected.startAt)} IST · {selected.lifecycle}</p><div className="checkpoint-buttons">{[60,50,45,40,38,36,35,15,-15].map((offset) => {
          const targetAt = new Date(Date.parse(selected.startAt) - offset * 60_000).toISOString();
          return <button key={offset} className="button secondary compact" disabled={busy || targetAt <= state.clock.nowAt} onClick={() => void action('clock/advance', { targetAt, jump, expectedClockVersion: state.clock.version })}>{offset > 0 ? `S − ${offset} min` : 'S + 15 min'}</button>;
        })}</div></>}
        {checkIn && <><p>Status: {checkIn.status}{checkIn.required ? ' · Response required' : ''}{checkIn.followUpRequired ? ' · Human follow-up required' : ''}</p><p>Replacement search: {checkIn.searchState ?? 'Not opened'}. Use the replacement offer cards below to act as an eligible demo professional.</p>
          <details className="call-record"><summary>Scheduled and executed stages</summary><ol className="demo-stages">{checkIn.stages.map((stage) => <li key={stage.stage}><strong>{stage.stage.replaceAll('_',' ')}</strong> · {bookingTime(stage.dueAt)} IST · {stage.state}{stage.executedAt && <> · Executed {bookingTime(stage.executedAt)} IST</>}</li>)}</ol></details>
          <h3>Simulated human calls</h3>{!checkIn.calls.length && <p>No simulated calls have started.</p>}
          {checkIn.calls.map((call) => <article className="demo-call" key={call.id}><p>Simulated human call {call.sequence}: <strong>{call.outcome}</strong>{call.outcome === 'scheduled' && ` · Planned ${call.plannedOutcome}`}{call.stale ? ' · Stale' : ''}</p><p>Scheduled {bookingTime(call.scheduledAt)} IST{call.startedAt ? ` · Started ${bookingTime(call.startedAt)} IST` : ' · Not started'}</p>
            {['scheduled','ringing'].includes(call.outcome) && <div className="inline-actions">{['unanswered','answered','busy','failed'].map((outcome) => <button className="button secondary compact" key={outcome} disabled={busy} onClick={() => void action(`calls/${call.id}/outcome`, { outcome })}>{outcome}</button>)}</div>}
          </article>)}
          <OperatorResponse key={checkIn.assignmentId} checkIn={checkIn} busy={busy} action={action} />
        </>}
      </section>
      <div id="offers" key={`${state.settings.generation}-${selected?.id}`}>
        <ReplacementOffers operatorKey={key} bookingId={selected?.id} />
        <DemoServiceProgress operatorKey={key} bookingId={selected?.id} />
      </div>
      <ScenarioControls state={state} busy={busy} action={action} />
      <OperatorHistory state={state} busy={busy} action={action} />
    </>}
  </main>;
}
