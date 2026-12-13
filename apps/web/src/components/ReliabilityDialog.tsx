import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export function ReliabilityDialog({ title, children, close, busy = false }: { title: string; children: ReactNode; close: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.showModal();
    return () => { ref.current?.close(); previous?.focus(); };
  }, []);
  return <dialog className="reliability-dialog" ref={ref} aria-labelledby="reliability-dialog-title" onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
    <h2 id="reliability-dialog-title">{title}</h2>{children}
    <button type="button" className="button secondary" disabled={busy} onClick={close}>Close</button>
  </dialog>;
}
