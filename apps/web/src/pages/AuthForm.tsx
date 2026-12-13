import { useState } from 'react';
import { useSession } from '../app/SessionProvider';

export function AuthForm({ professional = false, signup = false }: { professional?: boolean; signup?: boolean }) {
  const session = useSession();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  return <main id="main" className="auth-main"><div className="auth-stack">
    <a href="/" className="back-link">← Back to portal selection</a>
    <section className="auth-card">
      <div><h1>{professional ? 'Service professional log in' : signup ? 'Create your account' : 'Customer log in'}</h1>
        <p>{professional ? 'Sign in to manage your assigned Urban Company appointments.' : signup ? 'Book home services and keep track of your appointments.' : 'Welcome back. Manage your bookings and service updates.'}</p></div>
      {!signup && <aside className="demo-credentials" aria-label={professional ? 'Professional demo account' : 'Customer demo account'}>
        <strong>Use these details to try the demo</strong>
        <dl>
          <dt>Email</dt><dd>{professional ? 'rahul@uc.demo.test' : 'customer@uc.demo.test'}</dd>
          <dt>Password</dt><dd>{professional ? 'ProviderDemo!2026' : 'CustomerDemo!2026'}</dd>
        </dl>
        <p>This account is shared. Use fictional booking details only.</p>
      </aside>}
      <form onSubmit={async (event) => {
        event.preventDefault(); if (pending) return;
        const form = new FormData(event.currentTarget); setPending(true); setError(null);
        try {
          if (signup) await session.signup(String(form.get('name')), String(form.get('email')), String(form.get('password')));
          else await session.login(String(form.get('email')), String(form.get('password')), professional ? 'professional' : 'customer');
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not sign in.'); }
        finally { setPending(false); }
      }} aria-describedby={error ? 'auth-error' : undefined}>
        {error && <p id="auth-error" className="form-error" role="alert">{error}</p>}
        {signup && <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={80} disabled={pending} /></label>}
        <label>Email address<input name="email" type="email" autoComplete="username" required maxLength={254} disabled={pending} /></label>
        <div className="auth-password"><label htmlFor="auth-password">Password</label><div className="password-field"><input id="auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} aria-describedby="password-hint" required minLength={8} maxLength={128} disabled={pending} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'Hide' : 'Show'}</button></div><span id="password-hint" className="field-hint">8-128 characters</span></div>
        <button className="button primary" type="submit" disabled={pending}>{pending ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
      </form>
      {professional ? <p className="fine-print">One predefined professional account. Professional self-signup is not available.</p> : <p>{signup ? 'Already have an account? ' : 'New to the demo? '}<a className="text-link" href={signup ? '/customer/login' : '/customer/signup'}>{signup ? 'Log in' : 'Sign up'}</a></p>}
    </section>
    {signup && <aside className="demo-account-note"><strong>Demo accounts only</strong><p>Test account details are in the project README. Use fictional information when creating an account. No email verification or real service booking takes place here.</p></aside>}
  </div></main>;
}
