// Shows a UPI QR code for one order, for the customer to scan at handover.
import { useState } from 'react'
import { t } from './i18n'
import QRCode from 'qrcode'
import { api, errorText, money } from './api'

type Code = { upiId: string; payeeName: string; amount: string; image: string }

export default function UpiPay({ orderId }: { orderId: string }) {
  const [code, setCode] = useState<Code>()
  const [problem, setProblem] = useState('')
  const show = async () => {
    setProblem('')
    try {
      const found = await api<Omit<Code, 'image'> & { link: string }>(`/payment/upi/${orderId}`)
      setCode({ ...found, image: await QRCode.toDataURL(found.link, { width: 480, margin: 2 }) })
    } catch (error) { setProblem(errorText(error)) }
  }
  return <div className="upi">
    {!code ? <button type="button" className="ops-secondary" onClick={show}>{t('Show UPI QR code')}</button> : <>
      <img src={code.image} alt={t('UPI QR code to pay {amount} to {name}', { amount: money(Number(code.amount)), name: code.payeeName })} />
      <p><b>{money(Number(code.amount))}</b> to {code.payeeName}<br /><small>{code.upiId}</small></p>
      <p className="ops-muted">{t('Check the money has arrived before handing over. A screen on the customer’s phone is not proof.')}</p>
      <button type="button" className="ops-link" onClick={() => setCode(undefined)}>{t('Hide code')}</button>
    </>}
    {problem && <p className="ops-error" role="alert">{problem}</p>}
  </div>
}
