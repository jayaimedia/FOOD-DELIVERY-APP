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

describe('signing in with an email code', () => {
  const email = `code-${Date.now()}@example.test`;
  const last = async e => (await call('GET', `/auth/code/_last?email=${encodeURIComponent(e)}`)).b.code;

  it('creates a customer from a right code, and the code works once', async () => {
    expect(ok(await call('GET', '/auth/options')).emailCode).toBe(true);
    ok(await call('POST', '/auth/code/request', null, { email }));
    const code = await last(email);
    expect(code).toMatch(/^\d{6}$/);
    const wrong = code === '000000' ? '111111' : '000000';
    ok(await call('POST', '/auth/code/verify', null, { email, code: wrong }), 400);
    const first = ok(await call('POST', '/auth/code/verify', null, { email, code, firstName: 'Ravi' }));
    expect(first.user.role).toBe('CUSTOMER');
    expect(first.user.firstName).toBe('Ravi');
    expect(first.isNew).toBe(true);
    ok(await call('POST', '/auth/code/verify', null, { email, code }), 400);
  });

  it('locks a code after five wrong tries and limits how often one can be asked for', async () => {
    const e = `lock-${Date.now()}@example.test`;
    ok(await call('POST', '/auth/code/request', null, { email: e }));
    const code = await last(e);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) ok(await call('POST', '/auth/code/verify', null, { email: e, code: wrong }), 400);
    ok(await call('POST', '/auth/code/verify', null, { email: e, code }), 400);
    ok(await call('POST', '/auth/code/request', null, { email: e }), 429);
  });

  it('keeps store, rider and admin accounts on passwords, and cancels an unproven password', async () => {
    ok(await call('POST', '/auth/code/request', null, { email: 'admin@quickcart.local' }));
    ok(await call('POST', '/auth/code/verify', null, { email: 'admin@quickcart.local', code: await last('admin@quickcart.local') }), 403);
    const squat = `squat-${Date.now()}@example.test`;
    ok(await call('POST', '/auth/register', null, { email: squat, phone: `9${String(Date.now()).slice(-9)}`, password: PASSWORD, firstName: 'S', lastName: 'Q' }), 201);
    ok(await call('POST', '/auth/code/request', null, { email: squat }));
    ok(await call('POST', '/auth/code/verify', null, { email: squat, code: await last(squat) }));
    ok(await call('POST', '/auth/login', null, { email: squat, password: PASSWORD }), 401);
  });
});

describe('signing in with a Firebase phone code', () => {
  const firebaseToken = async (phone, claims = {}) => new SignJWT({ phone_number: phone, auth_time: Math.floor(Date.now() / 1000), firebase: { sign_in_provider: 'phone' }, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer('https://securetoken.google.com/test-project').setAudience(claims.aud || 'test-project').setSubject('uid').setIssuedAt().setExpirationTime('5m')
    .sign(await importJWK(inject('googleKey'), 'RS256'));
  const number = () => `7${String(Date.now()).slice(-9)}`;

  it('offers the web settings, and creates a customer once for a right token', async () => {
    expect(ok(await call('GET', '/auth/options')).phoneCode.projectId).toBe('test-project');
    const local = number();
    const first = ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${local}`), firstName: 'Sita' }));
    expect(first.user.role).toBe('CUSTOMER');
    expect(first.user.phone).toBe(local);
    expect(first.user.firstName).toBe('Sita');
    expect(first.isNew).toBe(true);
    const second = ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${local}`) }));
    expect(second.user.id).toBe(first.user.id);
    expect(second.isNew).toBe(false);
    ok(await call('POST', '/auth/login', null, { email: local, password: '!' }), 401);
  });

  it('refuses forged, stale, misdirected and non-Indian tokens, and staff accounts', async () => {
    ok(await call('POST', '/auth/phone', null, { idToken: 'not-a-token' }), 401);
    ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${number()}`, { aud: 'other-project' }) }), 401);
    ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${number()}`, { auth_time: Math.floor(Date.now() / 1000) - 3600 }) }), 401);
    ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${number()}`, { firebase: { sign_in_provider: 'password' } }) }), 401);
    ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken('+14155550100') }), 401);
    const staffPhone = number();
    ok(await call('POST', '/auth/register', null, { email: `fb-staff-${Date.now()}@example.test`, phone: staffPhone, password: PASSWORD, firstName: 'S', lastName: 'T', role: 'MERCHANT' }), 201);
    ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${staffPhone}`) }), 403);
  });

  it('cancels a password set before the number was proven', async () => {
    const local = number();
    const email = `fb-squat-${Date.now()}@example.test`;
    ok(await call('POST', '/auth/register', null, { email, phone: local, password: PASSWORD, firstName: 'S', lastName: 'Q' }), 201);
    ok(await call('POST', '/auth/phone', null, { idToken: await firebaseToken(`+91${local}`) }));
    ok(await call('POST', '/auth/login', null, { email, password: PASSWORD }), 401);
  });
});
