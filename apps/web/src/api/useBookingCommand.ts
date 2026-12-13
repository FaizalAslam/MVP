import { useRef, useState } from 'react';
import { api, ClientError } from './client';
import { refreshResources } from './liveUpdates';

/** Preserve a request key across an ambiguous network failure. */
export function useBookingCommand(onChanged: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef({ input: '', key: '' });
  async function run(path: string, body: Record<string, unknown>, csrf: string | null) {
    if (busy) return false;
    const input = JSON.stringify([path, body]);
    if (attempt.current.input !== input) attempt.current = { input, key: crypto.randomUUID() };
    setBusy(true); setError(null);
    try {
      await api(path, { method: 'POST', body, csrf, idempotencyKey: attempt.current.key });
      refreshResources(); onChanged(); return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save your choice. Try again.');
      if (reason instanceof ClientError && reason.status === 409) { refreshResources(); onChanged(); }
      return false;
    } finally { setBusy(false); }
  }
  return { run, busy, error, clear: () => setError(null) };
}
