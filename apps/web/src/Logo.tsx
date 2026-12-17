import { useBrand } from './theme'

/** Our own mark: a delivery pin moving fast. An uploaded logo from the admin replaces it. */
export function LogoMark() {
  return <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect width="64" height="64" rx="18" fill="var(--brand, #0e6e78)" />
    <path d="M39 10c-10.5 0-18 7.6-18 17.5C21 39 32 48 39 55c7-7 18-16 18-27.500C57 17.600 49.5 10 39 10z" fill="#fff" />
    <circle cx="39" cy="28" r="9" fill="var(--offer, #f2d59c)" />
    <path d="M7 22h10M4 31h13M9 40h11" stroke="var(--sky, #c4eae7)" strokeWidth="4.5" strokeLinecap="round" />
  </svg>
}

/** Mark and two-colour name. */
export function Logo() {
  const { appName, logoDataUrl } = useBrand()
  const cut = Math.ceil(appName.length * 0.6)
  return <>
    {logoDataUrl ? <img className="brand-logo" src={logoDataUrl} alt="" /> : <LogoMark />}
    <span className="brand-name">{appName.slice(0, cut)}<em>{appName.slice(cut)}</em></span>
  </>
}
