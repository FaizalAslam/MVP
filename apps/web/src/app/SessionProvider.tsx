import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SessionResponse, SessionUser, UserRole } from '../../../../packages/contracts/dist/index.js';
import { api } from '../api/client';

interface SessionContextValue {
  demoEnabled?: boolean;
  user: SessionUser | null;
  csrfToken: string | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  login: (email: string, password: string, role: UserRole) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const Context = createContext<SessionContextValue | null>(null);
export const roleHome = (user: SessionUser) => user.role === 'customer' ? '/uc' : '/professional/appointments';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionResponse>({ user: null, csrfToken: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    setError(null);
    try {
      const result = await api<SessionResponse>('/api/auth/session');
      if (current === generation.current) setSession(result);
    } catch (reason) {
      if (current === generation.current) { setSession({ user: null, csrfToken: null }); setError(reason instanceof Error ? reason.message : 'Could not load your session.'); }
    } finally { if (current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    void refresh();
    const expire = () => { ++generation.current; setSession({ user: null, csrfToken: null }); };
    const check = () => { if (document.visibilityState === 'visible') void refresh(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) { setLoading(true); void refresh(); } };
    window.addEventListener('uc-session-expired', expire);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', restore);
    return () => { ++generation.current; window.removeEventListener('uc-session-expired', expire); window.removeEventListener('focus', check); window.removeEventListener('pageshow', restore); };
  }, [refresh]);
  async function authenticate(path: string, body: unknown) {
    ++generation.current;
    const result = await api<SessionResponse>(path, { method: 'POST', body });
    if (!result.user) throw new Error('Could not open your session. Please try again.');
    // One navigation owner: prevent the public-route guard from starting a second
    // redirect while this explicit post-authentication navigation is in progress.
    setLoading(true); setSession(result); setError(null);
    window.location.assign(roleHome(result.user));
  }
  async function logout() {
    await api<SessionResponse>('/api/auth/logout', { method: 'POST', body: {}, csrf: session.csrfToken, idempotencyKey: crypto.randomUUID() });
    // Keep the private-route guard in its loading state until the public page loads.
    // Otherwise clearing the user can race this navigation with a login redirect.
    ++generation.current; setLoading(true); setSession({ user: null, csrfToken: null });
    window.location.replace('/');
  }
  return <Context.Provider value={{ ...session, loading, error, refresh,
    login: (email, password, role) => authenticate('/api/auth/login', { email, password, role }),
    signup: (name, email, password) => authenticate('/api/auth/customer/signup', { name, email, password }), logout,
  }}>{children}</Context.Provider>;
}
export function useSession(): SessionContextValue {
  const value = useContext(Context);
  if (!value) throw new Error('SessionProvider missing');
  return value;
}
