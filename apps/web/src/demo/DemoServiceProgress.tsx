import { useCallback, useEffect, useRef, useState } from 'react';
import { bookingTime } from '../components/BookingCard';

interface Progress {
  bookingId: string; bookingVersion: number; scheduleRevision: number; lifecycle: string;
  startAt: string; assignmentId: string; assignmentVersion: number; arrivedAt: string | null;
  providerId: string; professionalName: string; assignmentState: string;
}
export function DemoServiceProgress({ operatorKey, bookingId }: { operatorKey: string; bookingId: string | undefined }) {
  const [items, setItems] = useState<Progress[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const attempt = useRef({ input: '', key: '' });
  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/demo/service-progress', { headers: { 'X-Demo-Key': operatorKey } });
      const body = await response.json(); if (!response.ok) throw new Error(body.error?.message ?? 'Could not load replacement progress.');
      setItems(body.items);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not load replacement progress.'); }
  }, [operatorKey]);
  useEffect(() => { void refresh(); const timer = setInterval(() => void refresh(), 3000); return () => clearInterval(timer); }, [refresh]);
  async function update(item: Progress, action: 'arrived' | 'complete' | 'accept') {
    const body = { providerId: item.providerId, expectedVersion: item.bookingVersion, scheduleRevision: item.scheduleRevision, assignmentVersion: item.assignmentVersion };
    const input = JSON.stringify([item.assignmentId, action, body]);
    if (attempt.current.input !== input) attempt.current = { input, key: crypto.randomUUID() };
    setBusy(true); setError(null); setMessage(null);
    try {
      const response = await fetch(`/api/demo/assignments/${encodeURIComponent(item.assignmentId)}/${action}`, {
        method: 'POST', headers: { 'X-Demo-Key': operatorKey, 'X-UC-Request': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, idempotencyKey: attempt.current.key }),
      });
      const result = await response.json(); if (!response.ok) throw new Error(result.error?.message ?? 'Could not update replacement progress.');
      setMessage(action === 'accept' ? 'Appointment accepted by the selected demo actor. Arrival confirmation is still separate.' : action === 'arrived' ? 'Replacement arrival recorded. The customer must choose Start service now.' : 'Customer-approved service completed. Capacity has been released.');
      await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not update replacement progress.'); await refresh(); }
    finally { setBusy(false); }
  }
  const visible = items.filter((item) => !bookingId || item.bookingId === bookingId);
  return <section className="reliability-card"><h2>Replacement arrival and completion</h2><p>Act as the selected replacement professional. These reports are simulated and do not verify location. Customer consent still controls service start.</p>
    <button className="button secondary" disabled={busy} onClick={() => { setError(null); void refresh(); }}>Refresh service progress</button>
    {!visible.length && <p>No active replacement assignment for this appointment.</p>}
    {visible.map((item) => <article className="demo-call" key={item.assignmentId}><h3>{item.professionalName}</h3><p>{bookingTime(item.startAt)} IST · {item.lifecycle}</p>
      {item.assignmentState === 'offered' && <button className="button primary" disabled={busy} onClick={() => void update(item, 'accept')}>Accept appointment as {item.professionalName}</button>}
      {item.assignmentState === 'accepted' && !item.arrivedAt && <button className="button primary" disabled={busy} onClick={() => void update(item, 'arrived')}>Mark arrived as {item.professionalName}</button>}
      {item.arrivedAt && item.lifecycle !== 'in_service' && <p>Arrival reported. Waiting for the customer to start service.</p>}
      {item.lifecycle === 'in_service' && <button className="button primary" disabled={busy} onClick={() => void update(item, 'complete')}>Complete service as {item.professionalName}</button>}
    </article>)}
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </section>;
}
