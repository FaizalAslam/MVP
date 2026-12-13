import { useState } from 'react';
import type { BookingDetail as Detail } from '../../../../packages/contracts/dist/index.js';
import { useResource } from '../api/useResource';
import { BookingCard, bookingTime, isHistory } from '../components/BookingCard';
import { LoadState } from '../components/LoadState';
import { Icon } from '../components/Icon';
import { LiveStatus } from '../api/liveUpdates';
import { RequestActions } from '../provider/RequestActions';
import { money } from './BookingPanel';
import { CheckInCard } from '../provider/CheckInCard';
import { RecoveryPanel } from './RecoveryPanel';
import { ArrivalDecision } from './ArrivalDecision';
import { ServiceProgress } from '../provider/ServiceProgress';
import { HumanSupportPanel } from '../components/HumanSupportPanel';
import '../styles/recovery.css';
import { ReplacementArrivalPanel } from './ReplacementArrivalPanel';

export function BookingDetail({ id, professional = false }: { id: string; professional?: boolean }) {
  const back = professional ? '/professional/appointments' : '/bookings';
  const { data, loading, error, retry } = useResource<Detail>(`/api${back}/${encodeURIComponent(id)}`, true);
  const [help, setHelp] = useState(() => new URLSearchParams(location.search).has('help'));
  return <main id="main" className="focus-page detail-page"><div className="page-title"><div><a className="back-icon" href={back} aria-label="Back to appointments">←</a><h1>Appointment details</h1></div>{!professional && <button className="button secondary help-button" onClick={() => setHelp(true)}>Help</button>}</div>
    <LiveStatus />
    {loading || error || !data ? <LoadState error={error} retry={retry} label="Loading appointment…" /> : <>
      <BookingCard booking={data} professional={professional}>{professional && <RequestActions booking={data} onChanged={retry} />}</BookingCard>
      {!isHistory(data) && !data.assignment?.arrivalReportedAt && data.lifecycle !== 'in_service' && data.activeAssignmentId && (!professional || data.activeAssignmentId === data.assignment?.id) && <CheckInCard bookingId={data.id} professional={professional} />}
      {!professional && <ReplacementArrivalPanel bookingId={data.id} />}
      <section className="detail-section"><h2>Service details</h2><dl><div><dt>Customer</dt><dd>{data.customerName}</dd></div><div><dt>Service address</dt><dd>{data.address}</dd></div><div><dt>Appointment price</dt><dd>{money(data.priceMinor)} <small>Demo price · no payment collected</small></dd></div></dl></section>
      {professional ? <ServiceProgress booking={data} onChanged={retry} /> : <><ArrivalDecision booking={data} onChanged={retry} help={() => setHelp(true)} /><RecoveryPanel booking={data} onChanged={retry} help={() => setHelp(true)} /></>}
      {data.lifecycle === 'in_service' && (!professional || data.activeAssignmentId === data.assignment?.id) && <p className="service-finished" role="status">Service is in progress with your explicit approval.</p>}
      {data.lifecycle === 'completed' && <p className="service-finished" role="status">Service completed{data.serviceCompletedAt ? ` at ${bookingTime(data.serviceCompletedAt)} IST` : ''}.</p>}
      {data.scheduleHistory.length > 1 && <section className="detail-section"><h2>Schedule history</h2><ol className="schedule-history">{data.scheduleHistory.map((schedule) => <li key={schedule.revision}>Revision {schedule.revision}: {bookingTime(schedule.startAt)} IST</li>)}</ol></section>}
      <section className="detail-section"><h2>Appointment history</h2><ul className="event-history">{data.history.map((event, index) => <li key={`${event.type}-${index}`}><Icon name="clock" size={18} /><div><p>{event.message ?? event.type.replaceAll('_',' ')}</p><small>{bookingTime(event.occurredAt)} IST</small></div></li>)}</ul></section>
    </>}
    {help && data && !professional && <HumanSupportPanel booking={data} onChanged={retry} close={() => setHelp(false)} />}
  </main>;
}
