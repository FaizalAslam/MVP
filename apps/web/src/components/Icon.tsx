const paths: Record<string, string> = {
  user: 'M20 21v-2a8 8 0 0 0-16 0v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  home: 'm3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9',
  bookings: 'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12h8M8 16h6',
  headset: 'M4 14v-2a8 8 0 0 1 16 0v2M4 13H2v6h4v-6H4m16 0h2v6h-4v-6h2m0 6v3h-6',
  ac: 'M3 4h18v10H3zM6 10h12M7 18v3m5-3v3m5-3v3',
  check: 'm5 12 4 4L20 5',
  shield: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6zM7 11l4 4 6-7',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  star: 'm12 2 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z',
  gift: 'M3 8h18v5H3zM5 13v9h14v-9M12 8v14M12 8C4 8 6 0 10 3l2 5Zm0 0c8 0 6-8 2-5l-2 5Z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 2h6l1 4 4 1 2 5-3 3 1 5-5 2-3-3-5 1-3-5 2-4-1-4 4-2z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 6v6l4 3',
  search: 'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm6 14 6 6',
  tools: 'm3 21 9-9M14 3a6 6 0 0 0 7 7l-5 5-7-7 5-5Zm-2 12 6 6 3-3-6-6',
  clean: 'M6 4h5l1 4H5l1-4Zm-1 4-2 14h12L12 8M16 3l5 18M16 16h6',
  paint: 'M3 3h14v7H3zM17 6h4v8h-9v8',
  spa: 'M12 21C1 21 1 10 1 10c6 0 11 5 11 11Zm0 0c11 0 11-11 11-11-6 0-11 5-11 11Zm0-4C5 10 12 2 12 2s7 8 0 15Z',
  lock: 'M5 10h14v12H5zM8 10V6a4 4 0 0 1 8 0v4',
  wall: 'M3 3h18v18H3zM9 3v18M15 3v18',
  drop: 'M12 2S4 12 4 16a8 8 0 0 0 16 0c0-4-8-14-8-14Z',
  edit: 'm15 3 6 6-12 12H3v-6L15 3Zm-2 2 6 6',
};
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] ?? paths.bookings} /></svg>;
}
