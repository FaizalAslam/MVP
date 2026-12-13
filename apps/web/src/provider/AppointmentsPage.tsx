import { useState } from 'react';
import type { BookingSummary } from '../../../../packages/contracts/dist/index.js';
import { useResource } from '../api/useResource';
import { BookingCard, isHistory } from '../components/BookingCard';
import { LoadState } from '../components/LoadState';
import { Tabs } from '../components/Tabs';
import { LiveStatus } from '../api/liveUpdates';
import { RequestActions } from './RequestActions';
import { RequiredCheckIns } from './CheckInCard';

export function AppointmentsPage() {
  const { data, error, loading, retry } = useResource<{ bookings: BookingSummary[] }>('/api/professional/appointments', true);
  const [tab, setTab] = useState<'requests' | 'upcoming' | 'history'>('requests');
  const all = data?.bookings ?? [];
  const groups = {
    requests: all.filter((booking) => !isHistory(booking) && booking.activeAssignmentId === booking.assignment?.id && booking.assignment?.state === 'offered'),
    upcoming: all.filter((booking) => !isHistory(booking) && booking.activeAssignmentId === booking.assignment?.id && booking.assignment?.state === 'accepted'),
    history: all.filter((booking) => isHistory(booking) || booking.activeAssignmentId !== booking.assignment?.id),
  };
  return <main id="main" className="provider-page"><h1>My appointments</h1><LiveStatus /><RequiredCheckIns />
    <Tabs items={[{ id: 'requests', label: `New requests (${groups.requests.length})` },{ id: 'upcoming', label: `Upcoming (${groups.upcoming.length})` },{ id: 'history', label: `History (${groups.history.length})` }]} selected={tab} onChange={setTab} label="Appointment categories" />
    <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="booking-list">
      {loading || error ? <LoadState error={error} retry={retry} label="Loading assigned appointments…" /> : groups[tab].length ? groups[tab].map((booking) => <BookingCard key={booking.id} booking={booking} professional><RequestActions booking={booking} onChanged={retry} /></BookingCard>) : <div className="empty-state"><h2>No appointments in this tab</h2><p>Your assigned customer requests and appointments will appear here.</p></div>}
    </section>
    <p className="preview-note">New requests reserve your time until accepted or declined. All appointments here are for the local project demo.</p>
  </main>;
}
