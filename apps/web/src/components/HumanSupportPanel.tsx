import type { BookingDetail } from '../../../../packages/contracts/dist/index.js';
import { useSession } from '../app/SessionProvider';
import { useBookingCommand } from '../api/useBookingCommand';
import { ReliabilityDialog } from './ReliabilityDialog';

const supportState = {
  requested: 'Requested', queued: 'Queued for a human representative (demo)',
  callback_requested: 'Callback requested (demo)', connected: 'Demo connection',
  closed: 'Closed', failed: 'Request failed. You can try again.',
};
export function HumanSupportPanel({ booking, close, onChanged }: { booking: BookingDetail; close: () => void; onChanged: () => void }) {
  const { csrfToken } = useSession();
  const command = useBookingCommand(onChanged);
  return <ReliabilityDialog title="Talk to a representative" close={close} busy={command.busy}>
    <p>Your appointment is included with this request. You can ask for a human directly.</p>
    <p className="simulation-note">Demo: requests are recorded here. No real call or chat has been started.</p>
    <div className="inline-actions support-actions">{(['human_chat','human_callback'] as const).map((channel) => {
      const open = booking.supportRequests.some((item) => item.channel === channel && ['requested','queued','callback_requested','connected'].includes(item.state));
      return <button key={channel} className="button primary" disabled={command.busy || open} onClick={() => void command.run(`/api/bookings/${booking.id}/human-support`, { expectedVersion: booking.version, scheduleRevision: booking.scheduleRevision, channel }, csrfToken)}>{open ? channel === 'human_chat' ? 'Chat request recorded' : 'Callback request recorded' : channel === 'human_chat' ? 'Request human chat' : 'Request a callback'}</button>;
    })}</div>
    {command.error && <p className="form-error" role="alert">{command.error}</p>}
    <ul className="support-requests" aria-live="polite">{booking.supportRequests.map((item) => <li key={item.id}><strong>{item.channel === 'human_chat' ? 'Human chat' : 'Human callback'}</strong><span role={item.state === 'failed' ? 'alert' : undefined}>{supportState[item.state]}</span></li>)}</ul>
  </ReliabilityDialog>;
}
