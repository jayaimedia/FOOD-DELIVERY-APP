// Order notices inside the app: a bell with a count, a list, and a short pop-up when one arrives.
import { useCallback, useEffect, useRef, useState } from 'react'
import { noticeTitle, noticeBody } from './notice'
import { t } from './i18n'
import { api, send } from './api'
import { usePolling } from './hooks'
import Notify from './Notify'
import { ring } from './ring'

type Notice = { id: string; title: string; body: string; at: string; read: boolean }

const time = (at: string) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export default function Bell() {
  const [notices, setNotices] = useState<Notice[]>([])
  const [open, setOpen] = useState(false)
  const [popup, setPopup] = useState<Notice>()
  const newest = useRef<string>(undefined)
  const load = useCallback(async () => {
    const list = await api<Notice[]>('/notices')
    const first = list[0]
    // Nothing pops up for what was already there when the app opened.
    if (newest.current !== undefined && first && first.id !== newest.current && !first.read) { setPopup(first); ring() }
    newest.current = first?.id ?? ''
    setNotices(list)
  }, [])
  usePolling(load)
  useEffect(() => {
    if (!popup) return
    const timer = setTimeout(() => setPopup(undefined), 6000)
    return () => clearTimeout(timer)
  }, [popup])
  const unread = notices.filter(n => !n.read).length

  const toggle = () => {
    setPopup(undefined)
    if (open) setNotices(notices.map(n => ({ ...n, read: true })))
    else if (unread) void send('POST', '/notices/read').catch(() => {})
    setOpen(!open)
  }

  return <div className="bell" onKeyDown={e => { if (e.key === 'Escape' && open) toggle() }}>
    <button type="button" className="ghost bell-button" aria-expanded={open} aria-label={unread ? t('Notifications, {n} new', { n: unread }) : t('Notifications')} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4" /></svg>
      {unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}
    </button>
    {popup && <div className="bell-popup" role="status"><b>{noticeTitle(popup.title)}</b><small>{noticeBody(popup.body)}</small></div>}
    <div className="bell-panel" hidden={!open}>
      <Notify />
      {notices.length === 0 ? <p>{t('No notifications yet.')}</p> : <ul>{notices.map(n => <li key={n.id} className={n.read ? '' : 'new'}><span className="ch" aria-hidden="true">{noticeTitle(n.title).trim().charAt(0).toUpperCase()}</span><span className="txt"><b>{noticeTitle(n.title)}</b><span>{noticeBody(n.body)}</span></span><small>{time(n.at)}</small></li>)}</ul>}
    </div>
  </div>
}
