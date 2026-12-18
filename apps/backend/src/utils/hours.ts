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

const zone = () => process.env.STORE_TIMEZONE || 'Asia/Kolkata';
/** Local calendar day (yyyy-mm-dd) and clock minutes in the store's time zone. */
function localParts(at: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: zone(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

export const SCHEDULE_LEAD_MINUTES = 45;
export const SCHEDULE_DAYS = 2; // today, tomorrow and the day after
export const SCHEDULE_STEP = 30;

/** Why a chosen delivery time cannot be used, or null when it is fine. */
export function badSlot(store: Hours, when: Date, now = new Date()): string | null {
  if (Number.isNaN(when.getTime())) return 'Choose a valid time';
  if (when.getTime() < now.getTime() + SCHEDULE_LEAD_MINUTES * 60000) return `Choose a time at least ${SCHEDULE_LEAD_MINUTES} minutes from now`;
  const last = new Date(now.getTime() + SCHEDULE_DAYS * 86400000);
  if (localParts(when).day > localParts(last).day) return `You can schedule up to ${SCHEDULE_DAYS} days ahead`;
  if (localParts(when).minute % SCHEDULE_STEP !== 0) return 'Choose a time on the hour or half hour';
  // The store's own on/off switch is about now; hours decide whether it works at that time.
  if (!isOpenNow({ ...store, isOpen: true }, when)) return 'The store is closed at that time';
  return null;
}
