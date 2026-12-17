type Hours = { isOpen: boolean; opensAt?: string | null; closesAt?: string | null };

const minutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };

/**
 * A store takes orders when its switch is on and the local time is inside its hours.
 * Hours may run past midnight (18:00 to 02:00). Equal times, or closing at 23:59, include the whole end of day.
 */
export function isOpenNow(store: Hours, now = new Date()): boolean {
  if (!store.isOpen) return false;
  if (!store.opensAt || !store.closesAt || store.opensAt === store.closesAt) return true;
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: process.env.STORE_TIMEZONE || 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(now);
  const at = minutes(clock), opens = minutes(store.opensAt);
  const closes = store.closesAt === '23:59' ? 24 * 60 : minutes(store.closesAt);
  return opens < closes ? at >= opens && at < closes : at >= opens || at < closes;
}
