// Money from delivered orders, per store and per rider, for a chosen period.
import { useCallback, useState } from 'react'
import { t } from './i18n'
import { api, money } from './api'
import { usePolling } from './hooks'
import UpiSettings from './UpiSettings'

type Row = { id: string; name: string; orders: number; food: number; deliveryFees: number; platformFees: number; tax: number; total: number; cash: number; commission: number; due: number; discounts: number; upi: number }
type Report = { totals: Omit<Row, 'id' | 'name'>; stores: Row[]; riders: Row[] }

const STORE_COLUMNS = [['orders', 'Orders'], ['food', 'Food sales'], ['commission', 'Commission'], ['due', 'Store share'], ['deliveryFees', 'Delivery fees'], ['platformFees', 'Platform fee'], ['tax', 'Tax'], ['discounts', 'Discounts'], ['total', 'Customers paid'], ['upi', 'Paid by UPI'], ['cash', 'Cash held by store']] as const
const RIDER_COLUMNS = [['orders', 'Deliveries'], ['cash', 'Cash collected'], ['upi', 'Paid by UPI'], ['deliveryFees', 'Delivery fees on trips']] as const
type Columns = readonly (readonly [keyof Row, string])[]

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
const show = (key: keyof Row, value: number) => key === 'orders' ? value : money(value)

/** A spreadsheet file. Names starting like a formula are quoted so they are never run. */
function download(name: string, columns: Columns, rows: Row[]) {
  const cell = (value: string | number) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`
  const csv = [['Name', ...columns.map(c => c[1])], ...rows.map(r => [r.name, ...columns.map(c => r[c[0]])])].map(line => line.map(cell).join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function Payouts() {
  const [from, setFrom] = useState(() => `${today().slice(0, 8)}01`)
  const [to, setTo] = useState(today)
  const [report, setReport] = useState<Report & { period: string }>()
  const period = `from=${from}&to=${to}`
  const load = useCallback(async () => {
    if (from && to) setReport({ ...await api<Report>(`/admin/payouts?${period}`), period })
  }, [from, to, period])
  const { error } = usePolling(load)
  const current = report?.period === period ? report : undefined

  const table = (title: string, file: string, columns: Columns, rows: Row[], none: string) => <section>
    <div className="report-head"><h3>{t(title)}</h3>{rows.length > 0 && <button type="button" onClick={() => download(`${file}-${from}-to-${to}.csv`, columns, rows)}>{t('Download spreadsheet')}</button>}</div>
    {rows.length === 0 ? <p className="empty">{t(none)}</p> : <div className="card report"><table>
      <thead><tr><th scope="col">{t('Name')}</th>{columns.map(c => <th key={c[0]} scope="col">{t(c[1])}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}><th scope="row">{r.name}</th>{columns.map(c => <td key={c[0]}>{show(c[0], r[c[0]] as number)}</td>)}</tr>)}</tbody>
    </table></div>}
  </section>

  return <>
    <UpiSettings />
    <div className="period">
      <label>{t('From')}<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
      <label>{t('To')}<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
    </div>
    {error && <p className="alert" role="alert">{error}</p>}
    {!current ? !error && <p className="empty">{t('Loading…')}</p> : <>
      <section className="stats">
        {STORE_COLUMNS.filter(c => c[0] !== 'cash').map(([key, name]) => <div key={key} className="card stat"><small>{t(name)}</small><b>{show(key, current.totals[key as 'total'])}</b></div>)}
      </section>
      {table('Stores', 'stores', STORE_COLUMNS, current.stores, 'No delivered orders in this period.')}
      {table('Riders', 'riders', RIDER_COLUMNS, current.riders, 'No deliveries in this period.')}
      <small>{t('Delivered orders only. Commission uses each store\'s saved rate (15% unless changed), and store share is food sales less commission. No rider pay rule is set.')}</small>
    </>}
  </>
}
