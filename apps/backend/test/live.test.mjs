// Live updates: the stream needs a sign-in, and the people concerned are told when an order changes.
import { inject, describe, expect, it } from 'vitest';
import { adminToken, call, login, ok, order } from './helpers/api.mjs';

/** Opens the stream and collects event names until closed. */
async function listen(token) {
  const controller = new AbortController();
  const response = await fetch(inject('api') + '/events', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
  const seen = [];
  (async () => {
    const reader = response.body.getReader(); const text = new TextDecoder(); let buffer = '';
    try { for (;;) { const { done, value } = await reader.read(); if (done) break; buffer += text.decode(value, { stream: true }); for (const m of buffer.matchAll(/^event: (.+)$/gm)) seen.push(m[1]); buffer = buffer.slice(buffer.lastIndexOf('\n\n') + 2); } } catch { /* closed */ }
  })();
  return { response, seen, close: () => controller.abort() };
}
const until = async (test) => { for (let i = 0; i < 40 && !test(); i++) await new Promise((r) => setTimeout(r, 100)); };

describe('live updates', () => {
  it('needs a sign-in', async () => {
    expect((await fetch(inject('api') + '/events')).status).toBe(401);
  });

  it('tells the admin and the customer when an order is placed', async () => {
    const admin = await listen(await adminToken());
    expect(admin.response.status).toBe(200);
    expect(admin.response.headers.get('content-type')).toContain('text/event-stream');
    const customerToken = await login('customer@quickcart.local', 'customer123');
    const mine = await listen(customerToken);
    await until(() => admin.seen.includes('ready') && mine.seen.includes('ready'));
    const merchants = ok(await call('GET', '/merchants'));
    const store = merchants.data.find((m) => m.name === 'Tasty Bites');
    const placed = await order({ token: customerToken }, { id: 'prod-chicken-65' }, 1, 'PICKUP');
    await until(() => admin.seen.includes('order') && mine.seen.includes('order'));
    expect(admin.seen).toContain('order');
    expect(mine.seen).toContain('order');
    expect(placed.id).toBeTruthy();
    expect(store).toBeTruthy();
    ok(await call('POST', `/orders/${placed.id}/cancel`, customerToken, { reason: 'test' }));
    for (const c of [admin, mine]) c.close();
  });
});
