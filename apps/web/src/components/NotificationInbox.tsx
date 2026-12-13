import { useState } from 'react';
import type { InboxItem, SharedClock } from '../../../../packages/contracts/dist/index.js';
import { useSession } from '../app/SessionProvider';
import { api } from '../api/client';
import { useResource } from '../api/useResource';
import { refreshResources } from '../api/liveUpdates';
import { bookingTime } from './BookingCard';
import { ReliabilityDialog } from './ReliabilityDialog';

export function NotificationInbox() {
  const { user, csrfToken } = useSession();
  const { data, error, retry } = useResource<{ notifications: InboxItem[] }>('/api/notifications', true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const unread = data?.notifications.filter((item) => !item.readAt && item.deliveryState === 'inbox_delivered').length ?? 0;
  async function markRead(item: InboxItem) {
    setBusy(item.id); setFailure(null);
    try { await api(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'POST', csrf: csrfToken, body: { idempotencyKey: crypto.randomUUID() } }); retry(); refreshResources(); }
    catch (error) { setFailure(error instanceof Error ? error.message : 'Could not mark as read.'); }
    finally { setBusy(null); }
  }
  return <><button className="button secondary compact" onClick={() => setOpen(true)}>Inbox ({unread})</button>
    {open && <ReliabilityDialog title="Your appointment inbox" close={() => setOpen(false)}>
      <p>In-app updates only. Reading a reminder does not confirm arrival.</p>
      {error && <p role="alert">{error} <button className="button secondary" onClick={retry}>Retry</button></p>}
      {failure && <p role="alert">{failure}</p>}
      {!data && !error && <p role="status">Loading inbox…</p>}
      {data && !data.notifications.length && <p>No appointment updates yet.</p>}
      <ul className="inbox-list">{data?.notifications.map((item) => <li key={item.id} className={item.readAt ? 'inbox-read' : ''}>
        <p>{item.message}</p><small>{bookingTime(item.createdAt)} IST · {item.readAt ? 'Read' : item.deliveryState === 'inbox_delivered' ? 'Delivered to inbox' : item.deliveryState === 'failed' ? 'Delivery failed; retry pending' : 'Queued'}</small>
        <div className="inline-actions"><a className="text-link" href={`${user?.role === 'professional' ? '/professional/appointments' : '/bookings'}/${encodeURIComponent(item.bookingId)}`}>Open appointment</a>
          {!item.readAt && item.deliveryState === 'inbox_delivered' && <button className="button secondary compact" disabled={!!busy} onClick={() => void markRead(item)}>Mark read</button>}</div>
      </li>)}</ul>
    </ReliabilityDialog>}
  </>;
}
export function SharedClockStatus() {
  const { data, error } = useResource<SharedClock>('/api/clock', true);
  return <p className="shared-clock">{error ? 'Server time unavailable' : data ? `${data.mode === 'controlled' ? 'Shared demo time' : 'Server time'}: ${bookingTime(data.nowAt)} IST` : 'Loading server time…'}</p>;
}
