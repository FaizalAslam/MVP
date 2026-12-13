import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReplacementOfferView } from '../../../../packages/contracts/dist/index.js';
import { bookingTime } from '../components/BookingCard';
import '../styles/replacements.css';

export function ReplacementOffers({ operatorKey, bookingId }: { operatorKey: string; bookingId?: string | undefined }) {
  const [offers, setOffers] = useState<ReplacementOfferView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const attempt = useRef({ payload: '', key: '' });
  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/demo/replacements', { headers: { 'X-Demo-Key': operatorKey }, credentials: 'same-origin' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? 'Could not load replacement offers.');
      setOffers(result.offers); setError(null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load replacement offers.'); }
  }, [operatorKey]);
  useEffect(() => { void refresh(); const timer = setInterval(() => void refresh(), 5000); return () => clearInterval(timer); }, [refresh]);
  async function act(offer: ReplacementOfferView, action: 'accept' | 'decline') {
    if (pending) return;
    const body = { providerId: offer.providerId, expectedOfferVersion: offer.version,
      ...(action === 'accept' ? { expectedSearchVersion: offer.searchVersion, expectedBookingVersion: offer.bookingVersion }
        : { reason: 'This demo professional is unavailable for the appointment.' }) };
    const payload = JSON.stringify({ action, offerId: offer.id, ...body });
    if (attempt.current.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() };
    setPending(true); setError(null); setMessage(null);
    try {
      const response = await fetch(`/api/demo/replacement-offers/${encodeURIComponent(offer.id)}/${action}`, {
        method: 'POST', credentials: 'same-origin', headers: { 'X-Demo-Key': operatorKey, 'X-UC-Request': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, idempotencyKey: attempt.current.key }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? 'Could not respond to this offer.');
      setMessage(action === 'accept' ? 'Replacement confirmed and original assignment removed. Check the customer’s arrival decision separately.' : 'This offer was declined. The appointment remains open for other candidates.');
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update the offer.'); }
    finally { setPending(false); }
  }
  const visible = bookingId ? offers.filter((offer) => offer.bookingId === bookingId) : offers;
  return <section className="reliability-card replacement-offers"><h2>Replacement professional offers</h2>
    <p>Demo actor controls only. No additional public provider login or real dispatch is created. Arrival must fit the original time or a maximum 15-minute delay.</p>
    <button className="button secondary" disabled={pending} onClick={() => void refresh()}>Refresh replacement offers</button>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {!visible.length && <p>No replacement offers for this appointment. Three unanswered calls and eligible capacity are required.</p>}
    {visible.map((offer) => <article className="replacement-offer" key={offer.id}><div><h3>{offer.professionalName}</h3><p>{offer.serviceName} · {offer.serviceArea} · {offer.durationMinutes} minutes</p><p>Original appointment: {bookingTime(offer.startAt)} IST</p><p>Proposed arrival: <strong>{bookingTime(offer.arrivalAt)} IST</strong></p><p>Status: {offer.state} · Search: {offer.searchState}</p></div>
      {offer.state === 'open' && offer.searchState === 'open' && <div className="inline-actions"><button className="button primary" disabled={pending} onClick={() => void act(offer, 'accept')}>Accept as {offer.professionalName}</button><button className="button secondary" disabled={pending} onClick={() => void act(offer, 'decline')}>Decline offer</button></div>}
    </article>)}
  </section>;
}
