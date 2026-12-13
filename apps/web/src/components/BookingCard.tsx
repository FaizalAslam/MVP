import type { BookingSummary } from '../../../../packages/contracts/dist/index.js';
import { Icon } from './Icon';
import type { ReactNode } from 'react';

export const bookingTime = (value: string) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
export const isHistory = (booking: BookingSummary) => ['completed','cancelled_by_customer'].includes(booking.lifecycle);
export function bookingStatus(booking: BookingSummary) {
  if (booking.lifecycle === 'completed') return 'Completed';
  if (booking.lifecycle === 'cancelled_by_customer') return 'Cancelled';
  if (booking.lifecycle === 'in_service') return 'Service in progress';
  if (booking.assignment?.state === 'declined') return 'Request declined';
  if (booking.assignment?.state === 'cancelled_by_provider') return 'Professional cancelled';
  if (booking.assignment?.state === 'unassigned_unresponsive' || booking.assignment?.state === 'superseded') return 'Reassigned';
  if (booking.assignment?.state === 'offered') return 'Awaiting acceptance';
  if (booking.assignment?.etaAt && booking.assignment.etaAt > booking.startAt) return 'Arrival delayed';
  if (booking.lifecycle === 'needs_recovery') return 'Needs attention';
  return 'Appointment confirmed';
}
export function BookingCard({ booking, professional = false, children }: { booking: BookingSummary; professional?: boolean; children?: ReactNode }) {
  return <article className="booking-card">
    <div className="booking-card-top"><span className="booking-art"><Icon name="ac" size={40} /></span><div className="booking-heading"><small>Booking #{booking.id}</small><h2>{booking.serviceName}</h2><p>{bookingTime(booking.startAt)} IST</p><p>Est. {Math.round((Date.parse(booking.endAt) - Date.parse(booking.startAt)) / 60_000)} mins</p></div><span className={`status-badge ${bookingStatus(booking) === 'Arrival delayed' ? 'status-delayed' : booking.lifecycle === 'confirmed' && booking.activeAssignmentId === booking.assignment?.id ? 'status-success' : ''}`}>{bookingStatus(booking)}</span></div>
    <div className="booking-meta"><p><Icon name={professional ? 'user' : 'tools'} />{professional ? `Customer: ${booking.customerName}` : `Professional: ${booking.assignment?.professionalName ?? 'Not assigned'}`}</p><p><Icon name="pin" />{booking.serviceArea}</p></div>
    {booking.assignment?.reason && <p className="reason-text">Reason: {booking.assignment.reason}</p>}
    <div className="card-actions"><a className="button primary" href={`${professional ? '/professional/appointments' : '/bookings'}/${encodeURIComponent(booking.id)}`}>View appointment</a></div>
    {children}
  </article>;
}
