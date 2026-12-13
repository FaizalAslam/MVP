export function RoleIcon({ professional = false }: { professional?: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    {professional ? <>
      <path d="M4 9h16M6 9a6 6 0 0 1 12 0M10 3v5m4-5v5" />
      <path d="M8 10v3a4 4 0 0 0 8 0v-3M4 22v-2a5 5 0 0 1 5-5m6 0a5 5 0 0 1 5 5v2" />
    </> : <>
      <circle cx="12" cy="7" r="4" /><path d="M4 22v-3a8 8 0 0 1 16 0v3" />
    </>}
  </svg>;
}
