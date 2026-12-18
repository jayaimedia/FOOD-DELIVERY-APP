import { describe, expect, it } from 'vitest';
import { adminToken, call, ok } from './helpers/api.mjs';

describe('service areas', () => {
  it('lists the towns we deliver to', async () => {
    const list = ok(await call('GET', '/service-areas', null));
    expect(list.areas.map((a) => a.name)).toContain('Bapatla');
    expect(list.radiusKm).toBeGreaterThan(0);
  });

  it('tells the admin when someone picks a place far outside, once, and ignores places inside', async () => {
    const admin = await adminToken();
    const before = new Set(ok(await call('GET', '/notices', admin)).map((n) => n.id));
    expect(ok(await call('POST', '/service-areas/outside', null, { name: 'Bapatla', latitude: 15.9, longitude: 80.47 }))).toEqual({ outside: false });
    const far = { name: 'Hyderabad', latitude: 17.385, longitude: 78.4867 };
    expect(ok(await call('POST', '/service-areas/outside', null, far))).toEqual({ outside: true });
    expect(ok(await call('POST', '/service-areas/outside', null, far))).toEqual({ outside: true });
    await new Promise((r) => setTimeout(r, 300));
    const notices = ok(await call('GET', '/notices', admin));
    // Only the newest 30 notices are listed, so count the new ones rather than the total.
    expect(notices.filter((n) => !before.has(n.id)).length).toBe(1);
    expect(notices[0].title).toBe('Someone outside our area');
  });

  it('refuses bad input', async () => {
    for (const bad of [{ name: '', latitude: 1, longitude: 1 }, { name: 'x', latitude: 200, longitude: 1 }, { name: 'x', latitude: 1, longitude: 1, extra: 1 }]) {
      expect((await call('POST', '/service-areas/outside', null, bad)).s).toBe(400);
    }
  });
});
