// Voice search. Uses the browser's own speech recognition, so nothing is recorded or sent by us.
import { useRef, useState } from 'react'
import { t, locale } from './i18n'

type Recognition = {
  lang: string; interimResults: boolean; maxAlternatives: number; start: () => void; stop: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null
}
const Engine = (typeof window !== 'undefined' && ((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as (new () => Recognition) | false

export const voiceSupported = !!Engine

export function VoiceButton({ onHeard }: { onHeard: (text: string) => void }) {
  const [state, setState] = useState<'idle' | 'listening'>('idle')
  const [note, setNote] = useState('')
  const rec = useRef<Recognition | null>(null)
  if (!Engine) return null

  const toggle = () => {
    if (state === 'listening') { rec.current?.stop(); return }
    setNote('')
    const r = new Engine()
    r.lang = locale(); r.interimResults = false; r.maxAlternatives = 1
    r.onresult = e => { const text = e.results[0]?.[0]?.transcript?.trim(); if (text) onHeard(text) }
    r.onerror = e => setNote(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? t('Allow the microphone to search by voice.') : e.error === 'no-speech' ? t('We did not hear anything. Try again.') : t('Voice search did not work. Type instead.'))
    r.onend = () => setState('idle')
    rec.current = r
    try { r.start(); setState('listening') } catch { setNote(t('Voice search did not start.')) }
  }

  return <>
    <button type="button" className={`voice-button${state === 'listening' ? ' on' : ''}`} onClick={toggle} aria-pressed={state === 'listening'} aria-label={state === 'listening' ? t('Stop listening') : t('Search by voice')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM6 11a6 6 0 0012 0M12 17v4" /></svg>
    </button>
    <span className="visually-hidden" role="status">{state === 'listening' ? t('Listening') : note}</span>
    {note && <small className="voice-note" aria-hidden="true">{note}</small>}
  </>
}
