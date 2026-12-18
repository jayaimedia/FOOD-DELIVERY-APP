// Contact, franchise and policy pages. Each has its own address (…/#privacy), so it can be shared or linked.
import { useState } from 'react'
import { t } from './i18n'
import { send, errorText } from './api'
import { useBrand } from './theme'
import DeleteAccount from './DeleteAccount'

// Fill these in once confirmed; empty ones are not shown.
const CONTACT = { phone: '', email: '', address: '' }
const UPDATED = '17 December 2026'
// Put the real page addresses here. Anything left empty is not shown, so no link goes nowhere.
const SOCIAL = { LinkedIn: '', Instagram: '', YouTube: '', Facebook: '', X: '' }
const STORES = { 'App Store': '', 'Google Play': '' }
const ICONS: Record<keyof typeof SOCIAL, string> = {
  LinkedIn: 'M5 9v10M5 5v.5M10 19v-10M10 13c0-5 9-5 9 0v6',
  Instagram: 'M8 3h8a5 5 0 015 5v8a5 5 0 01-5 5H8a5 5 0 01-5-5V8a5 5 0 015-5zM12 8a4 4 0 100 8 4 4 0 000-8zM17.5 6.5v.5',
  YouTube: 'M3 8c0-2 1-3 3-3h12c2 0 3 1 3 3v8c0 2-1 3-3 3H6c-2 0-3-1-3-3zM10 9l5 3-5 3z',
  Facebook: 'M14 21v-8h3l.5-3H14V8c0-1 .5-2 2-2h2V3h-3c-3 0-4 2-4 4v3H8v3h3v8',
  X: 'M4 4l16 16M20 4L4 20',
}

export const INFO_PAGES = {
  privacy: 'Privacy policy', security: 'Security', terms: 'Terms of use', refunds: 'Cancellation and refunds',
  help: 'Help and support', fraud: 'Report a fraud', contact: 'Contact us', franchise: 'Franchise with us', 'delete-account': 'Delete your account',
} as const
export type InfoPage = keyof typeof INFO_PAGES
export const infoFromHash = (): InfoPage | null => {
  const name = location.hash.slice(1)
  return Object.hasOwn(INFO_PAGES, name) ? name as InfoPage : null
}

type Section = [string, string]
type Policy = 'privacy' | 'security' | 'terms' | 'refunds' | 'help'
const isPolicy = (page: InfoPage): page is Policy => ['privacy', 'security', 'terms', 'refunds', 'help'].includes(page)
const POLICIES: Record<Policy, (app: string) => Section[]> = {
  security: () => [
    ['Your account', 'Passwords are stored only in scrambled (hashed) form, and the site is served over an encrypted connection.'],
    ['What we never ask for', `We never ask for your card number, bank PIN, UPI PIN or a password over the phone or by message.`],
    ['If something looks wrong', 'Change nothing and pay nothing. Tell us on the Report a fraud page.'],
  ],
  help: () => [
    ['Where is my order?', 'Open My orders and choose Track to see its progress and, during delivery, the rider on the map.'],
    ['Can I cancel?', 'Yes, from My orders, until the store starts preparing it.'],
    ['How do I pay?', 'When you receive your order: in cash, or by UPI QR code where offered.'],
    ['My account is waiting for a code', 'New accounts are activated by our team. Send us a message from Contact us if yours is taking long.'],
  ],
  privacy: app => [
    ['What we collect', `Your name, phone number, email, delivery addresses and orders. Riders also share their location while delivering (in the Android app this continues with the screen off, with a notification showing) and give licence and vehicle details. Stores give their address, menu and photos. Messages sent through our forms are stored. If you sign in with Google, we receive your name and email address from Google.`],
    ['Why we use it', `To run your account, deliver orders, show a rider's position to the customer waiting for that order, and answer your messages.`],
    ['Who sees it', `The store sees your order. The rider sees the delivery address and your contact number for that order. ${app} staff can see accounts and orders to help you. We do not sell your information.`],
    ['Cookies and browser storage', 'We do not use advertising or tracking cookies. Your browser stores your sign-in, chosen area and display settings so the app works.'],
    ['Maps', 'Maps and area search use OpenStreetMap services, which receive the area you look at or search for.'],
    ['Keeping and deleting', `We keep order records as long as the business and the law require. Ask us through Contact us to correct or delete your information.`],
  ],
  terms: app => [
    ['Using the service', `${app} connects you with local stores and riders. Give correct details and keep your password private.`],
    ['Orders and prices', 'Stores set item prices and availability. The bill shown at checkout includes delivery, platform fee and tax. You pay when you receive your order, in cash or by UPI where offered.'],
    ['Stores and riders', 'Stores are responsible for the quality and safety of what they sell. Riders must hold a valid licence and follow traffic rules.'],
    ['Content rules', 'Store names, menus, photos and reviews must be truthful, lawful and yours to use. We may remove content that is not.'],
    ['Misuse', 'We may suspend accounts that place false orders, abuse others or break the law.'],
  ],
  refunds: () => [
    ['Cancelling', 'You can cancel from Your orders until the store starts preparing it. After that, please call the store.'],
    ['Payment', 'You pay only on delivery or collection, so a cancelled order costs you nothing.'],
    ['Problems with an order', 'If items are missing, wrong or damaged, tell the store or contact us on the same day with your order number.'],
  ],
}

function EnquiryForm({ kind, fraud }: { kind: 'CONTACT' | 'FRANCHISE'; fraud?: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle')
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setState('busy'); setError('')
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    try { await send('POST', '/enquiries', { kind, ...fields, ...(fraud && { message: `FRAUD REPORT: ${fields.message}`.slice(0, 1500) }) }); setState('sent') }
    catch (e) { setError(errorText(e)); setState('idle') }
  }
  if (state === 'sent') return <div className="panel" role="status"><h3>Thank you</h3><p>We have your message and will call you back.</p></div>
  return <form className="panel checkout-form" onSubmit={submit}>
    {error && <div className="form-error" role="alert">{error}</div>}
    <label>Your name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
    <label>Phone<input name="phone" type="tel" required pattern="\+?[0-9 \-]{7,20}" autoComplete="tel" /></label>
    <label>Email (optional)<input name="email" type="email" maxLength={120} autoComplete="email" /></label>
    <label>{kind === 'FRANCHISE' ? 'Town you want to run it in' : 'Town (optional)'}<input name="town" maxLength={80} required={kind === 'FRANCHISE'} /></label>
    <label>{fraud ? 'What happened? Include the order number and any phone number used.' : kind === 'FRANCHISE' ? 'About you and your business' : 'Message'}<textarea name="message" required minLength={5} maxLength={1500} /></label>
    <button className="primary" type="submit" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send'}</button>
    <p className="muted">We use these details only to reply to you. See our <a href="#privacy">privacy policy</a>.</p>
  </form>
}

export function Info({ page }: { page: InfoPage }) {
  const { appName } = useBrand()
  return <main className="page slim info">
    <a className="back" href="#">‹ Back to {appName}</a>
    <h1>{INFO_PAGES[page]}</h1>
    {page === 'contact' && <>
      {Object.values(CONTACT).some(Boolean) && <div className="panel">
        {CONTACT.phone && <p>Phone: <a href={`tel:${CONTACT.phone}`}>{CONTACT.phone}</a></p>}
        {CONTACT.email && <p>Email: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></p>}
        {CONTACT.address && <p>{CONTACT.address}</p>}
      </div>}
      <p>Questions, complaints or a store that wants to join: send us a message.</p>
      <EnquiryForm key="contact" kind="CONTACT" />
    </>}
    {page === 'franchise' && <>
      <p>Want to run {appName} in your town? Tell us about yourself and we will get in touch.</p>
      <EnquiryForm key="franchise" kind="FRANCHISE" />
    </>}
    {page === 'fraud' && <>
      <p>Tell us about a suspicious call, message, payment request or order. Do not include passwords or PINs.</p>
      <EnquiryForm key="fraud" kind="CONTACT" fraud />
    </>}
    {page === 'delete-account' && <DeleteAccount app={appName} />}
    {isPolicy(page) && <>
      <p className="muted">Last updated {UPDATED}</p>
      {POLICIES[page](appName).map(([title, text]) => <section key={title}><h3>{title}</h3><p>{text}</p></section>)}
    </>}
  </main>
}

export function Footer() {
  const { appName, tagline } = useBrand()
  const social = Object.entries(SOCIAL).filter(([, url]) => url) as [keyof typeof SOCIAL, string][]
  const stores = Object.entries(STORES).filter(([, url]) => url)
  const link = (id: InfoPage) => <a key={id} href={`#${id}`}>{t(INFO_PAGES[id])}</a>
  return <footer className="site-footer">
    <div className="foot-brand"><b>{appName}</b><span>{t(tagline)}</span></div>
    <nav aria-label={t('Learn more')}><h2>{t('Learn more')}</h2>{(['privacy', 'security', 'terms', 'refunds', 'delete-account'] as const).map(link)}<a href="/photo-credits.html">{t('Photo credits')}</a></nav>
    <nav aria-label={t('Help')}><h2>{t('Help')}</h2>{(['help', 'fraud', 'contact', 'franchise'] as const).map(link)}</nav>
    <div>
      <h2>{social.length ? t('Social links') : t('On your phone')}</h2>
      {social.length > 0 && <p className="social">{social.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" aria-label={name}><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg></a>)}</p>}
      {stores.length ? <p className="stores">{stores.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer"><small>{t('Get it on')}</small>{name}</a>)}</p>
        : <p>{t('Order from your phone’s browser. Apps for the App Store and Google Play are not available yet.')}</p>}
    </div>
    <p className="copy">{t('By using {name} you agree to our', { name: appName })} <a href="#terms">{t('Terms of use')}</a>, <a href="#privacy">{t('Privacy policy')}</a> {t('and content rules. All trademarks belong to their respective owners.')}<br />© {new Date().getFullYear()} {appName}. {t('All rights reserved.')}</p>
  </footer>
}
