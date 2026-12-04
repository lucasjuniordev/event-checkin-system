/** credencial com o check + "na lista" (serifa itálica e grotesca) */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="12" y="5" width="40" height="54" rx="9" fill="none" stroke="currentColor" strokeWidth="4" />
        <rect x="25" y="12" width="14" height="4.5" rx="2.25" fill="currentColor" />
        <path d="m21.5 36 7.5 7.5 14-16" fill="none" stroke="#f0c674" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="logo-txt"><i>na</i>lista</span>
    </span>
  )
}
