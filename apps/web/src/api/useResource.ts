import { useEffect, useRef, useState } from 'react';
import { api } from './client';

export function useResource<T>(path: string, live = false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const loadedPath = useRef<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    if (loadedPath.current !== path) setLoading(true);
    setError(null);
    void api<T>(path, { signal: controller.signal }).then((result) => { if (active) { loadedPath.current = path; setData(result); } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load this page.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [path, attempt]);
  useEffect(() => {
    if (!live) return;
    const update = () => setAttempt((value) => value + 1);
    window.addEventListener('uc-data-changed', update);
    return () => window.removeEventListener('uc-data-changed', update);
  }, [live]);
  return { data, error, loading, retry: () => setAttempt((value) => value + 1) };
}
