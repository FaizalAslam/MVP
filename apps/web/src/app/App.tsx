import { SessionProvider, useSession } from './SessionProvider';
import { UcHeader, CustomerNav } from '../components/UcHeader';
import { Router } from './Router';
import '../styles/screens.css';
import '../styles/booking.css';
import { LiveUpdates } from '../api/liveUpdates';
import { NotificationInbox, SharedClockStatus } from '../components/NotificationInbox';
import { DemoPanel } from '../demo/DemoPanel';
import '../styles/reliability.css';

function AppShell() {
  const { user, demoEnabled } = useSession();
  return <div className={`app-shell${user?.role === 'customer' ? ' customer-shell' : ''}`}>
    <a href="#main" className="skip-link">Skip to content</a><UcHeader />
    {user && <div className="reliability-toolbar"><SharedClockStatus /><NotificationInbox /></div>}
    {window.location.pathname === '/demo' && demoEnabled ? <DemoPanel /> : <Router key={user?.id ?? 'guest'} />}
    <footer className="site-footer"><p>Graduation project prototype. No real payments, calls or home services.</p></footer>
    {user?.role === 'customer' && <CustomerNav mobile />}
  </div>;
}
export function App() { return <SessionProvider><LiveUpdates><AppShell /></LiveUpdates></SessionProvider>; }
