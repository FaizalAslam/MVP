export function UcMark({ large = false }: { large?: boolean }) {
  return <span className={`uc-mark${large ? ' uc-mark-large' : ''}`} aria-hidden="true">UC</span>;
}

export function UcHeader() {
  const { user, logout } = useSession();
  const [notice, setNotice] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const home = window.location.pathname === '/uc';
  const pro = user?.role === 'professional';
  return <header className="site-header">
    <div className="header-inner">
      <a href={user ? pro ? '/professional/appointments' : '/uc' : '/'} className="brand" aria-label="Urban Company demo home">
        <UcMark /><span>Urban Company{pro ? ' Pro' : ''}</span>
      </a>
      {home && <>
        <div className="home-location"><span>At your doorstep</span><small>Saket · New Delhi <span aria-hidden="true">⌄</span></small></div>
        <form className="home-search" role="search" onSubmit={(event) => { event.preventDefault(); const term = String(new FormData(event.currentTarget).get('service') ?? '').trim(); if (!term || /ac|air.condition/i.test(term)) window.location.assign('/uc?book=ac-service'); else setNotice(true); }}><Icon name="search" /><input name="service" aria-label="Search for a service" placeholder="Search AC service" type="search" /><button className="sr-only" type="submit">Search</button></form>
      </>}
      {user?.role === 'customer' && <CustomerNav />}
      {pro && <div className="professional-identity"><Icon name="user" /><div><strong>{user.displayName}</strong><small>AC &amp; Appliance Specialist</small></div>
        <button className="button secondary compact" disabled={pending} onClick={async () => { setPending(true); setError(null); try { await logout(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not log out.'); setPending(false); } }}>{pending ? 'Logging out…' : 'Log out'}</button>
      </div>}
      {!user && <span className="demo-label">Project prototype</span>}
    </div>
    {error && <p className="header-error" role="alert">{error}</p>}
    {notice && <NoticeDialog title="Service search" message="Only AC service & repair is included in this demo. Select AC & Appliance Repair to book an appointment." onClose={() => setNotice(false)} />}
  </header>;
}
import { useState } from 'react';
import { useSession } from '../app/SessionProvider';
import { Icon } from './Icon';
import { NoticeDialog } from './NoticeDialog';


export function CustomerNav({ mobile = false }: { mobile?: boolean }) {
  const path = window.location.pathname;
  return <nav className={mobile ? 'mobile-nav' : 'customer-nav'} aria-label={mobile ? 'Mobile navigation' : 'Primary navigation'}>
    {[['/uc','UC','home'],['/bookings','My bookings','bookings'],['/profile','Profile','user']].map(([href, label, icon]) => <a key={href} href={href} aria-current={path === href || (href === '/bookings' && path.startsWith('/bookings/')) ? 'page' : undefined}>{mobile && <Icon name={icon ?? 'home'} />}<span>{label}</span></a>)}
  </nav>;
}
