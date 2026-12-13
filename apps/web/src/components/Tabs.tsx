import type { KeyboardEvent } from 'react';

export function Tabs<T extends string>({ items, selected, onChange, label }: {
  items: { id: T; label: string }[]; selected: T; onChange: (id: T) => void; label: string;
}) {
  function key(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % items.length : event.key === 'ArrowLeft' ? (index - 1 + items.length) % items.length : event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    const item = items[next]; if (item) onChange(item.id);
    (event.currentTarget.parentElement?.children[next] as HTMLButtonElement | undefined)?.focus();
  }
  return <div className="tabs" role="tablist" aria-label={label}>{items.map((item, index) =>
    <button key={item.id} id={`tab-${item.id}`} role="tab" aria-selected={selected === item.id} aria-controls={`panel-${item.id}`} tabIndex={selected === item.id ? 0 : -1} onKeyDown={(event) => key(event, index)} onClick={() => onChange(item.id)}>{item.label}</button>,
  )}</div>;
}
