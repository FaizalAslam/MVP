import { useEffect, useRef } from 'react';

export function NoticeDialog({ title, message, onClose }: { title: string; message: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close(); }, []);
  return <dialog ref={ref} className="notice-dialog" aria-labelledby="notice-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <h2 id="notice-title">{title}</h2><p>{message}</p><button className="button primary" onClick={onClose} autoFocus>Got it</button>
  </dialog>;
}
