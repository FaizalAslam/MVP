export function LoadState({ error, retry, label = 'Loading…' }: { error?: string | null; retry?: () => void; label?: string }) {
  return <div className="load-state" role={error ? 'alert' : 'status'}>
    <p>{error ?? label}</p>{error && retry && <button className="button secondary" onClick={retry}>Try again</button>}
  </div>;
}
