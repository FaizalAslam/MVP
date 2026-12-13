import { useState } from 'react';
import type { BookingSummary } from '../../../../packages/contracts/dist/index.js';
import { useResource } from '../api/useResource';
import { BookingCard, bookingTime, isHistory } from '../components/BookingCard';
import { LoadState } from '../components/LoadState';
import { Tabs } from '../components/Tabs';
import { ReliabilityDialog } from '../components/ReliabilityDialog';
import { LiveStatus } from '../api/liveUpdates';

export function BookingsPage() {
  const { data, error, loading, retry } = useResource<{ bookings: BookingSummary[] }>('/api/bookings', true);
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const [help, setHelp] = useState(() => new URLSearchParams(location.search).has('help'));
  const bookings = (data?.bookings ?? []).filter((booking) => isHistory(booking) === (tab === 'history'));
  if (tab === 'upcoming') bookings.sort((a, b) => a.startAt.localeCompare(b.startAt));
  return <main id="main" className="focus-page bookings-page"><div className="page-title"><div><a className="back-icon" href="/uc" aria-label="Back to UC">←</a><h1>My bookings</h1></div><button className="button secondary help-button" onClick={() => setHelp(true)}>Help</button></div>
    <LiveStatus /><Tabs items={[{ id: 'upcoming', label: 'Upcoming' },{ id: 'history', label: 'Completed' }]} selected={tab} onChange={setTab} label="Booking categories" />
    <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="booking-list">
      {loading || error ? <LoadState error={error} retry={retry} label="Loading your bookings…" /> : bookings.length ? bookings.map((booking) => <BookingCard key={booking.id} booking={booking} />) : <div className="empty-state"><h2>{data?.bookings.length ? 'No bookings in this tab.' : 'No bookings yet.'}</h2><p>{data?.bookings.length ? 'Your appointments will appear here.' : "Looks like you haven’t experienced quality services at home."}</p><a className="text-link" href="/uc">Explore our services →</a></div>}
    </section>
    {help && <ReliabilityDialog title="Talk to a representative" close={() => setHelp(false)}>
      <p>Choose an appointment to request a simulated chat or callback. No real call or chat will start.</p>
      {loading || error ? <LoadState label="Loading appointments…" error={error} retry={retry} /> : data?.bookings.length
        ? <div className="support-appointments">{data.bookings.map(item => <a key={item.id} className="button secondary"
            href={`/bookings/${encodeURIComponent(item.id)}?help`}>{item.serviceName} · {bookingTime(item.startAt)} IST · #{item.id}</a>)}</div>
        : <p>Support requests need an appointment. Your bookings will appear here after you make a request.</p>}
    </ReliabilityDialog>}
  </main>;
}
