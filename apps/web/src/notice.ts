// Notices are written by the server in English. This shows them in the chosen language by matching the fixed sentences.
// Anything that does not match (for example a future message) is shown as it came.
import { t } from './i18n'

const TEMPLATES: [RegExp, string, (m: RegExpMatchArray) => Record<string, string>][] = [
  [/^(.+), order (\S+)\. Waiting for the store to accept\.$/, '{store}, order {n}. Waiting for the store to accept.', m => ({ store: m[1], n: m[2] })],
  [/^Order (\S+) is waiting for you to accept\.$/, 'Order {n} is waiting for you to accept.', m => ({ n: m[1] })],
  [/^Order (\S+) was cancelled\.$/, 'Order {n} was cancelled.', m => ({ n: m[1] })],
  [/^Pick up from (.+)\.$/, 'Pick up from {store}.', m => ({ store: m[1] })],
  [/^(.+), order (\S+)$/, '{store}, order {n}', m => ({ store: m[1], n: m[2] })],
]

export function noticeTitle(title: string) {
  return t(title)
}

export function noticeBody(body: string) {
  for (const [pattern, key, vars] of TEMPLATES) {
    const m = body.match(pattern)
    if (m) return t(key, vars(m))
  }
  return body
}
