import { useEffect } from 'react';
import { useSession, roleHome } from './SessionProvider';
import { RoleSelection } from '../pages/RoleSelection';
import { CustomerAuth } from '../pages/CustomerAuth';
import { ProviderLogin } from '../pages/ProviderLogin';
import { LoadState } from '../components/LoadState';
import { HomePage } from '../customer/HomePage';
import { BookingsPage } from '../customer/BookingsPage';
import { ProfilePage } from '../customer/ProfilePage';
import { BookingDetail } from '../customer/BookingDetail';
import { AppointmentsPage } from '../provider/AppointmentsPage';

function Redirect({ to }: { to: string }) {
  useEffect(() => { window.location.replace(to); }, [to]);
  return <main id="main"><LoadState label="Opening your portal…" /></main>;
}
export function Router() {
  const { user, loading, error, refresh } = useSession();
  const path = window.location.pathname;
  if (loading || error) return <main id="main"><LoadState error={error} retry={() => void refresh()} label="Loading your session…" /></main>;
  if (path === '/') return user ? <Redirect to={roleHome(user)} /> : <RoleSelection />;
  if (['/customer/login','/customer/signup','/professional/login'].includes(path)) {
    if (user) return <Redirect to={roleHome(user)} />;
    return path === '/professional/login' ? <ProviderLogin /> : <CustomerAuth signup={path.endsWith('/signup')} />;
  }
  const pro = path.startsWith('/professional/appointments');
  const customer = ['/uc','/bookings','/profile'].includes(path) || path.startsWith('/bookings/');
  if (pro || customer) {
    if (!user) return <Redirect to={pro ? '/professional/login' : '/customer/login'} />;
    if ((pro && user.role !== 'professional') || (customer && user.role !== 'customer')) return <main id="main" className="placeholder-main"><section className="placeholder-card"><h1>This is the other portal</h1><p>Your account has access to its own appointments and profile.</p><a className="text-link" href={roleHome(user)}>Return to your portal</a></section></main>;
    if (path === '/uc') return <HomePage />;
    if (path === '/profile') return <ProfilePage />;
    if (path === '/bookings') return <BookingsPage />;
    if (path.startsWith('/bookings/')) return <BookingDetail id={path.slice('/bookings/'.length)} />;
    if (path === '/professional/appointments') return <AppointmentsPage />;
    if (path.startsWith('/professional/appointments/')) return <BookingDetail professional id={path.slice('/professional/appointments/'.length)} />;
  }
  return <main id="main" className="placeholder-main"><section className="placeholder-card"><h1>Page not found</h1><a className="text-link" href="/">Return home</a></section></main>;
}
