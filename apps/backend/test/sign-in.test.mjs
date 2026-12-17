import { beforeAll, describe, expect, inject, it } from 'vitest';
import { importJWK, SignJWT } from 'jose';
import { account, adminToken, call, ok, PASSWORD } from './helpers/api.mjs';

const CLIENT = 'test-123.apps.googleusercontent.com';
let admin;
beforeAll(async () => { admin = await adminToken(); });

const googleToken = async (email, claims = {}) => new SignJWT({ email, email_verified: true, given_name: 'Goo', family_name: 'Gle', ...claims })
  .setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer('https://accounts.google.com').setAudience(claims.aud || CLIENT).setExpirationTime('5m')
  .sign(await importJWK(inject('googleKey'), 'RS256'));

describe('signing in with a phone number', () => {
  it('accepts the number however it was typed, with the right password only', async () => {
    const local = `9${String(Date.now()).slice(-9)}`;
    const email = `phone-${local}@example.test`;
    ok(await call('POST', '/auth/register', null, { email, phone: `+91${local}`, password: PASSWORD, firstName: 'P', lastName: 'H' }), 201);
    for (const typed of [local, `+91 ${local}`, `0${local}`, email]) ok(await call('POST', '/auth/login', null, { email: typed, password: PASSWORD }));
    ok(await call('POST', '/auth/login', null, { email: local, password: 'WrongPass1!' }), 401);
    const again = await call('POST', '/auth/register', null, { email: `x${email}`, phone: local, password: PASSWORD, firstName: 'P', lastName: 'H' });
    expect(again.s).toBe(409);
  });
});

describe('signing in with Google', () => {
  it('is off until an admin saves a client ID', async () => {
    ok(await call('PUT', '/admin/google', admin, { clientId: '' }));
    expect(ok(await call('GET', '/auth/options')).google).toBeNull();
    ok(await call('POST', '/auth/google', null, { credential: await googleToken('a@example.test') }), 401);
    ok(await call('PUT', '/admin/google', admin, { clientId: 'nonsense' }), 400);
  });

  it('creates a customer once, asks for a phone, and lets them delete the account', async () => {
    ok(await call('PUT', '/admin/google', admin, { clientId: CLIENT }));
    const email = `g-${Date.now()}@example.test`;
    const first = ok(await call('POST', '/auth/google', null, { credential: await googleToken(email) }));
    expect(first.user.role).toBe('CUSTOMER');
    expect(first.user.phone).toBeNull();
    const second = ok(await call('POST', '/auth/google', null, { credential: await googleToken(email) }));
    expect(second.user.id).toBe(first.user.id);
    ok(await call('POST', '/auth/login', null, { email, password: '!' }), 401);
    ok(await call('POST', '/auth/me/phone', second.accessToken, { phone: `8${String(Date.now()).slice(-9)}` }));
    ok(await call('POST', '/auth/me/delete', second.accessToken, { credential: await googleToken('someone@example.test') }), 400);
    ok(await call('POST', '/auth/me/delete', second.accessToken, { credential: await googleToken(email) }));
  });

  it('refuses forged or misdirected tokens, staff, and unproven password accounts', async () => {
    ok(await call('POST', '/auth/google', null, { credential: 'not-a-token' }), 401);
    ok(await call('POST', '/auth/google', null, { credential: await googleToken('a@example.test', { aud: 'other.apps.googleusercontent.com' }) }), 401);
    ok(await call('POST', '/auth/google', null, { credential: await googleToken('a@example.test', { email_verified: false }) }), 401);
    for (const role of ['MERCHANT', 'CUSTOMER']) {
      const someone = await account(admin, role);
      ok(await call('POST', '/auth/google', null, { credential: await googleToken(someone.email) }), 403);
    }
    ok(await call('PUT', '/admin/google', admin, { clientId: '' }));
  });
});
