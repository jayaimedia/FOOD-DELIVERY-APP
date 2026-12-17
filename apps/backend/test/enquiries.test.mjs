import { describe, expect, it } from 'vitest';
import { adminToken, account, call, ok } from './helpers/api.mjs';

describe('contact and franchise messages', () => {
  const message = { kind: 'FRANCHISE', name: 'Ravi', phone: '9000000111', town: 'Chirala', message: 'I would like a franchise.' };

  it('saves a message that only the admin can read', async () => {
    const admin = await adminToken();
    ok(await call('POST', '/enquiries', null, message), 201);
    expect(ok(await call('GET', '/admin/enquiries', admin))[0]).toMatchObject(message);
    expect((await call('GET', '/admin/enquiries', null)).s).toBe(401);
    const c = await account(admin, 'CUSTOMER');
    expect((await call('GET', '/admin/enquiries', c.token)).s).toBe(403);
  });

  it('refuses incomplete or unexpected fields', async () => {
    for (const bad of [{ ...message, phone: 'abc' }, { ...message, message: '' }, { ...message, extra: 1 }]) {
      expect((await call('POST', '/enquiries', null, bad)).s).toBe(400);
    }
  });
});
