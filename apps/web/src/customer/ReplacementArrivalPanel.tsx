import type { RecoverySnapshot } from '../../../../packages/contracts/dist/index.js';
import { useResource } from '../api/useResource';
import { bookingTime } from '../components/BookingCard';
import { Icon } from '../components/Icon';
import { LoadState } from '../components/LoadState';
import '../styles/replacements.css';

/** Customer approval is separate from a replacement professional accepting the job. */
export function ReplacementArrivalPanel({ bookingId }: { bookingId: string }) {
  const { data, error, retry } = useResource<RecoverySnapshot>(`/api/bookings/${encodeURIComponent(bookingId)}/recovery`, true);
  if (error) return <section className="replacement-arrival"><LoadState error={error} retry={retry} /></section>;
  if (!data || ['cancelled_by_customer','completed','in_service'].includes(data.lifecycle) || (!data.replacementAssigned && data.searchState !== 'open')) return null;
  const state = data;
  const delay = state.etaAt ? Math.max(0, Math.round((Date.parse(state.etaAt) - Date.parse(state.startAt)) / 60000)) : null;
  return <section className={`replacement-arrival${state.consentRequired ? ' replacement-delayed' : ''}`} aria-label="Replacement and arrival choices">
    <h2><Icon name="clock" />{state.searchState === 'open' ? 'Looking for another professional' : state.replacementAssigned ? 'Your replacement professional' : 'Your revised arrival time'}</h2>
    <p>Original appointment: {bookingTime(state.startAt)} IST</p>
    {state.replacementAssigned && <p><strong>{state.professionalName}</strong> is now assigned. Your original professional is no longer assigned.</p>}
    {state.etaAt ? <p><strong>Expected arrival: {bookingTime(state.etaAt)} IST</strong>{!!delay && <> · {delay} minutes later</>}</p> : <p>Arrival is not confirmed. No replacement has been promised.</p>}
    {state.consentRequired && <p>We’re sorry for the delay. Thank you for your patience and support. Your appointment has not been rescheduled; choose whether this arrival time works for you.</p>}
    {state.consentRequired && !state.consentAccepted && <><a className="text-link" href="#recovery-options">Review your appointment choices</a><p className="preview-note">Your agreement is required. Doing nothing does not accept the delay.</p></>}
    {state.consentRequired && state.consentAccepted && <p className="saved-message" role="status">You agreed to this arrival time. A further ETA change will require your agreement again.</p>}
  </section>;
}
