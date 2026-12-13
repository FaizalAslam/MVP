import type { HealthResponse } from '../../../../packages/contracts/dist/index.js';

export class ClientError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

export async function api<T>(path: string, options: {
  method?: string; body?: unknown; csrf?: string | null; signal?: AbortSignal; idempotencyKey?: string;
} = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const mutation = method !== 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (mutation) { headers['Content-Type'] = 'application/json'; headers['X-UC-Request'] = '1'; }
  if (options.csrf) headers['X-CSRF-Token'] = options.csrf;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  let response: Response;
  try {
    response = await fetch(path, {
      method, credentials: 'same-origin', headers,
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      ...(options.signal ? { signal: options.signal } : {}),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error('Could not connect. Check your connection and try again.');
  }
  const data: unknown = await response.json();
  if (!response.ok) {
    const error = data && typeof data === 'object' && 'error' in data ? data.error : null;
    const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : 'Something went wrong. Try again.';
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN';
    if (response.status === 401 && code === 'UNAUTHENTICATED') window.dispatchEvent(new Event('uc-session-expired'));
    throw new ClientError(response.status, code, message);
  }
  return data as T;
}

export async function getHealth(signal: AbortSignal): Promise<HealthResponse> {
  const response = await fetch('/api/health', { signal, credentials: 'same-origin' });
  if (!response.ok) throw new Error('The demo is unavailable. Please try again.');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object' || !('status' in data) || data.status !== 'ok' ||
    !('database' in data) || !data.database || typeof data.database !== 'object' ||
    !('status' in data.database) || data.database.status !== 'ready') {
    throw new Error('The demo is unavailable. Please try again.');
  }
  return data as HealthResponse;
}
