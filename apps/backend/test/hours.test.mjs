import { describe, expect, it } from 'vitest';
import { isOpenNow } from '../dist/utils/hours.js';

// India is 5 hours 30 minutes ahead of UTC.
const at = (ist) => new Date(`2026-12-19T${ist}:00+05:30`);
const store = (opensAt, closesAt, isOpen = true) => ({ isOpen, opensAt, closesAt });

describe('store opening hours', () => {
  it('follows the hours', () => {
    const day = store('09:00', '22:00');
    expect([at('08:59'), at('09:00'), at('21:59'), at('22:00')].map((t) => isOpenNow(day, t))).toEqual([false, true, true, false]);
  });
  it('handles hours that pass midnight', () => {
    const night = store('18:00', '02:00');
    expect([at('17:59'), at('23:30'), at('01:59'), at('02:00')].map((t) => isOpenNow(night, t))).toEqual([false, true, true, false]);
  });
  it('treats 23:59 and equal times as open to the end of the day', () => {
    expect(isOpenNow(store('00:00', '23:59'), at('23:59'))).toBe(true);
    expect(isOpenNow(store('09:00', '09:00'), at('03:00'))).toBe(true);
  });
  it('stays closed when the switch is off', () => {
    expect(isOpenNow(store('00:00', '23:59', false), at('12:00'))).toBe(false);
  });
});
