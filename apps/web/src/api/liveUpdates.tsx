import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useSession } from '../app/SessionProvider';

type Connection = 'connecting' | 'connected' | 'reconnecting';
const Context = createContext<Connection>('connecting');
export const refreshResources = () => window.dispatchEvent(new Event('uc-data-changed'));

export function LiveUpdates({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const [connection, setConnection] = useState<Connection>('connecting');
  useEffect(() => {
    if (!user) return;
    setConnection('connecting');
    const stream = new EventSource('/api/events');
    let polling: ReturnType<typeof setInterval> | undefined;
    let generation: string | undefined;
    const reset = () => {
      stream.close();
      if (location.pathname !== '/demo') location.replace(user?.role === 'customer' ? '/bookings' : '/professional/appointments');
    };
    stream.addEventListener('reset', reset);
    function connected(event: MessageEvent) {
      if (generation && generation !== event.data) { reset(); return; }
      generation = event.data;
      setConnection('connected');
      if (polling) clearInterval(polling);
      polling = undefined;
      refreshResources();
    }
    stream.addEventListener('snapshot', connected);
    stream.addEventListener('change', refreshResources);
    const disconnected = () => {
      setConnection('reconnecting');
      if (!polling) polling = setInterval(refreshResources, 5000);
    };
    stream.onerror = disconnected;
    window.addEventListener('focus', refreshResources);
    window.addEventListener('online', refreshResources);
    window.addEventListener('offline', disconnected);
    return () => { stream.close(); clearInterval(polling); window.removeEventListener('focus', refreshResources); window.removeEventListener('online', refreshResources); window.removeEventListener('offline', disconnected); };
  }, [user?.id]);
  return <Context.Provider value={connection}>{children}</Context.Provider>;
}

export function LiveStatus() {
  const state = useContext(Context);
  return <p className={`live-status live-${state}`} role="status">{state === 'connected' ? 'Updates connected' : state === 'connecting' ? 'Connecting to updates…' : 'Reconnecting · checking for updates every 5 seconds'}</p>;
}
