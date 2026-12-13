import { useEffect, useRef, useState } from 'react';
import { DECLINE_REASONS } from '../../../../packages/contracts/dist/index.js';
import type { BookingSummary } from '../../../../packages/contracts/dist/index.js';
import { api, ClientError } from '../api/client';
import { refreshResources } from '../api/liveUpdates';
import { useSession } from '../app/SessionProvider';

export function RequestActions({ booking, onChanged }: { booking: BookingSummary; onChanged: () => void }) {
  const { csrfToken } = useSession();
  const [declining, setDeclining] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const assignment = booking.assignment;
  if (!assignment || assignment.state !== 'offered' || booking.activeAssignmentId !== assignment.id || !['pending_provider','needs_recovery'].includes(booking.lifecycle)) return null;
  async function respond(action: 'accept' | 'decline', reasonCode?: string, reason?: string) {
    if (pending || !assignment) return;
    const body = { expectedVersion: booking.version, assignmentId: assignment.id, assignmentVersion: assignment.version,
      ...(action === 'decline' ? { reasonCode, ...(reasonCode === 'other' ? { reason } : {}) } : {}) };
    const payload = JSON.stringify({ action, body });
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() };
    setPending(true); setError(null);
    try {
      await api(`/api/professional/appointments/${encodeURIComponent(booking.id)}/${action}`, { method: 'POST', body, csrf: csrfToken, idempotencyKey: attempt.current.key });
      setDeclining(false); refreshResources(); onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update the request. Try again.');
      if (reason instanceof ClientError && reason.code === 'STALE_APPOINTMENT') { attempt.current = null; onChanged(); }
    } finally { setPending(false); }
  }
  return <div className="request-actions">
    <div className="inline-actions"><button className="button primary" disabled={pending} onClick={() => void respond('accept')}>{pending && !declining ? 'Accepting…' : 'Accept appointment'}</button><button className="button secondary" disabled={pending} onClick={() => { setError(null); setDeclining(true); }}>Decline request</button></div>
    <p className="field-hint">Accepting confirms the booking. Arrival confirmation is a separate action.</p>
    {error && !declining && <p className="form-error" role="alert">{error}</p>}
    {declining && <DeclineDialog pending={pending} error={error} onClose={() => { setDeclining(false); setError(null); }} onSubmit={(code, explanation) => void respond('decline', code, explanation)} />}
  </div>;
}

function DeclineDialog({ pending, error, onClose, onSubmit }: { pending: boolean; error: string | null; onClose: () => void; onSubmit: (code: string, explanation: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState('');
  useEffect(() => {
    const opener = document.activeElement;
    const dialog = ref.current; dialog?.showModal();
    return () => { dialog?.close(); if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); };
  }, []);
  return <dialog ref={ref} className="notice-dialog decline-dialog" aria-labelledby="decline-title" onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}>
    <h2 id="decline-title">Decline this request?</h2><p>The customer will see your reason. This releases your reserved time; it does not cancel their booking.</p>
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(code, String(new FormData(event.currentTarget).get('reason') ?? '')); }}>
      <label>Reason<select aria-label="Reason" required value={code} disabled={pending} onChange={(event) => setCode(event.target.value)} autoFocus><option value="">Select a reason</option>{Object.entries(DECLINE_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {code === 'other' && <label>Short explanation<textarea name="reason" required minLength={5} maxLength={240} disabled={pending} /><span className="field-hint">Use a general explanation. Leave out private health or contact details.</span></label>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="inline-actions"><button className="button secondary" type="button" disabled={pending} onClick={onClose}>Keep request</button><button className="button primary" disabled={pending}>{pending ? 'Declining…' : 'Confirm decline'}</button></div>
    </form>
  </dialog>;
}
