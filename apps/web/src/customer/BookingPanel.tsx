import { useEffect, useRef, useState } from 'react';
import type { AvailabilityResponse, AvailableSlot, BookingDetail, CatalogueResponse } from '../../../../packages/contracts/dist/index.js';
import { api, ClientError } from '../api/client';
import { useResource } from '../api/useResource';
import { useSession } from '../app/SessionProvider';
import { bookingTime } from '../components/BookingCard';
import { LoadState } from '../components/LoadState';

export const money = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(minor / 100);
const dayLabel = (date: string) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00+05:30`));

export function BookingPanel() {
  const resource = useResource<CatalogueResponse>('/api/services');
  return <main id="main" className="focus-page booking-page"><div className="page-title"><div><a href="/uc" className="back-icon" aria-label="Back to UC">←</a><h1>Book AC service</h1></div></div>
    {resource.loading || resource.error || !resource.data ? <LoadState error={resource.error} retry={resource.retry} label="Loading services." /> : <BookingForm catalogue={resource.data} refreshCatalogue={resource.retry} />}
  </main>;
}

function BookingForm({ catalogue, refreshCatalogue }: { catalogue: CatalogueResponse; refreshCatalogue: () => void }) {
  const { csrfToken } = useSession();
  const [date, setDate] = useState(catalogue.dates[0] ?? '');
  const [areaId, setAreaId] = useState(catalogue.areas[0]?.id ?? '');
  const service = catalogue.services.find((item) => item.id === 'ac-service');
  const slots = useResource<AvailabilityResponse>(`/api/availability?${new URLSearchParams({ serviceId: service?.id ?? '', areaId, date })}`);
  const [selected, setSelected] = useState<AvailableSlot | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const dirty = useRef(false);
  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => {
      if (dirty.current) { event.preventDefault(); event.returnValue = true; }
    };
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, []);
  if (!service) return <p role="alert">AC service is unavailable. Please try again later.</p>;
  return <form className="booking-form" onChange={() => { dirty.current = true; }} onSubmit={async (event) => {
    event.preventDefault(); if (pending || !selected) return;
    const form = new FormData(event.currentTarget);
    const body = { serviceId: service.id, serviceAreaId: areaId, date, slotId: selected.id, slotVersion: selected.version, quoteVersion: service.quoteVersion,
      address: { line1: String(form.get('line1')), city: 'New Delhi', postalCode: '110017' } };
    const payload = JSON.stringify(body);
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() };
    setPending(true); setError(null);
    try {
      const booking = await api<BookingDetail>('/api/bookings', { method: 'POST', body, csrf: csrfToken, idempotencyKey: attempt.current.key });
      dirty.current = false;
      window.location.assign(`/bookings/${encodeURIComponent(booking.id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create your booking. Try again.');
      if (reason instanceof ClientError && reason.status === 409) {
        attempt.current = null; setSelected(null);
        if (reason.code === 'QUOTE_CHANGED') refreshCatalogue(); else slots.retry();
      }
      setPending(false);
    }
  }}>
    <section className="booking-section"><h2>1. Service and address</h2><div className="service-quote"><strong>{service.name}</strong><span>{service.durationMinutes} minutes · {money(service.priceMinor)}</span></div>
      <label>Service area<select value={areaId} disabled={pending} onChange={(event) => { setAreaId(event.target.value); setSelected(null); }}>{catalogue.areas.map((area) => <option value={area.id} key={area.id}>{area.name}</option>)}</select></label>
      <label>House / flat and street<input name="line1" autoComplete="street-address" required minLength={5} maxLength={200} disabled={pending} placeholder="Use a fictional address for this demo" /></label>
      <p>New Delhi · 110017</p>
    </section>
    <section className="booking-section"><h2>2. Choose an appointment</h2><label>Date (IST)<select value={date} disabled={pending} onChange={(event) => { setDate(event.target.value); setSelected(null); }}>{catalogue.dates.map((day) => <option value={day} key={day}>{dayLabel(day)}</option>)}</select></label>
      {slots.loading || slots.error ? <LoadState error={slots.error} retry={slots.retry} label="Checking available appointments." /> : slots.data?.slots.length ? <fieldset className="slot-fieldset" disabled={pending}><legend>Available start times · India Standard Time</legend><div className="slot-grid">{slots.data.slots.map((slot) => <label className={`slot-option${selected?.id === slot.id ? ' selected' : ''}`} key={slot.id}><input type="radio" name="slot" value={slot.id} checked={selected?.id === slot.id} onChange={() => setSelected(slot)} required /><span>{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(slot.startAt))}</span><small>{slot.professionalName}</small></label>)}</div></fieldset> : <div className="empty-state"><h3>No appointments available on this date</h3><p>Choose another date or check again.</p><button type="button" className="button secondary" onClick={slots.retry}>Refresh availability</button></div>}
    </section>
    <section className="booking-section booking-review"><h2>3. Review your request</h2><p>{selected ? `${bookingTime(selected.startAt)} IST · ${selected.professionalName}` : 'Choose a time to continue.'}</p><div className="quote-total"><strong>Total demo price</strong><strong>{money(service.priceMinor)}</strong></div><p>{service.durationMinutes} minutes. No payment is collected. Your appointment awaits the professional’s acceptance.</p>
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="button primary" type="submit" disabled={pending || !selected || slots.loading || !!slots.error}>{pending ? 'Sending request…' : 'Confirm booking request'}</button>
    </section>
  </form>;
}
