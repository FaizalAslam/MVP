import { useState } from 'react';
import type { CustomerProfile } from '../../../../packages/contracts/dist/index.js';
import { api } from '../api/client';
import { useResource } from '../api/useResource';
import { useSession } from '../app/SessionProvider';
import { Icon } from '../components/Icon';
import { LoadState } from '../components/LoadState';
import { NoticeDialog } from '../components/NoticeDialog';

export function ProfilePage() {
  const session = useSession();
  const { data, loading, error, retry } = useResource<CustomerProfile>('/api/profile', true);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  if (loading || error || !data) return <main id="main" className="focus-page"><LoadState error={error} retry={retry} label="Loading your profile…" /></main>;
  return <main id="main" className="focus-page profile-page">
    <div className="profile-identity"><div><h1>{session.user?.displayName}</h1><p>{data.maskedPhone ?? data.email}</p><small>Customer account · {data.completedServiceCount} completed services</small></div><button className="icon-button" aria-label="Edit profile name" onClick={() => { setEditing(!editing); setFormError(null); setSaved(false); }}><Icon name="edit" /></button></div>
    {editing && <form className="profile-edit" onSubmit={async (event) => {
      event.preventDefault(); if (pending) return;
      const name = String(new FormData(event.currentTarget).get('name')); setPending(true); setFormError(null);
      try { await api<CustomerProfile>('/api/profile', { method: 'PATCH', body: { name }, csrf: session.csrfToken }); await session.refresh(); setEditing(false); setSaved(true); }
      catch (reason) { setFormError(reason instanceof Error ? reason.message : 'Could not update your name.'); }
      finally { setPending(false); }
    }}><label>Full name<input name="name" defaultValue={session.user?.displayName} required minLength={2} maxLength={80} autoFocus disabled={pending} /></label><div className="inline-actions"><button className="button primary" disabled={pending}>{pending ? 'Saving…' : 'Save name'}</button><button className="button secondary" type="button" disabled={pending} onClick={() => setEditing(false)}>Cancel</button></div></form>}
    {formError && <p className="form-error" role="alert">{formError}</p>}{saved && <p className="saved-message" role="status">Your name has been updated.</p>}
    <button className="referral-card" onClick={() => setNotice('Referral rewards are an illustrative part of this profile layout. No reward or payment is issued in this demo.')}><span className="referral-icon"><Icon name="gift" size={30} /></span><span><strong>Refer &amp; earn ₹50</strong><span>Get ₹50 when your friend completes their first booking</span><small>Illustrative offer</small></span><span aria-hidden="true">›</span></button>
    <div className="profile-menu">{[
      ['My Plans','bookings'],['My bookings','bookings'],['Help center','headset'],['Passes & membership','shield'],['My rating','star'],['Manage addresses','pin'],['Settings','settings'],['About UC','home'],
    ].map(([label, icon]) => label === 'My bookings' ? <a className="profile-row" href="/bookings" key={label}><Icon name={icon ?? 'bookings'} /><span>{label}</span><span aria-hidden="true">›</span></a> : <button className="profile-row" key={label} onClick={() => setNotice(label === 'Help center' ? 'Direct human support is not connected in this demo yet. No real call or chat has started. You will not be routed through an AI chatbot.' : `${label} is part of the reference layout and is not available in this demo.`)}><Icon name={icon ?? 'user'} /><span>{label}</span><span aria-hidden="true">›</span></button>)}</div>
    <button className="button logout-button" disabled={pending} onClick={async () => { setPending(true); setFormError(null); try { await session.logout(); } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'Could not log out.'); setPending(false); } }}>{pending ? 'Please wait…' : 'Logout'}</button>
    {notice && <NoticeDialog title="Project demo" message={notice} onClose={() => setNotice(null)} />}
  </main>;
}
