// "Continue with Google". Off until an admin saves a Google OAuth client ID. For customers only.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { FastifyPluginAsync } from 'fastify';
import { createLocalJWKSet, createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { AuthService } from './service.js';
import { phoneForms } from './phone.js';
import { emailCodesOn } from './emailcode.js';
import { phoneSignInConfig } from './firebasephone.js';

const file = () => resolve(join(dirname((process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '').split('?')[0]), 'google.json'));

export function googleClientId(): string {
  try {
    return JSON.parse(readFileSync(file(), 'utf8')).clientId || '';
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw error;
  }
}

// The tests sign their own tokens; everywhere else only Google's published keys count.
const keys = process.env.NODE_ENV === 'test' && process.env.GOOGLE_TEST_JWKS
  ? createLocalJWKSet(JSON.parse(process.env.GOOGLE_TEST_JWKS))
  : createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** Who Google says this is, or null if the token is not a genuine one made for this site. */
export async function googlePerson(credential: string) {
  const clientId = googleClientId();
  if (!clientId) return null;
  try {
    const { payload } = await jwtVerify(credential, keys, { audience: clientId, issuer: ['https://accounts.google.com', 'accounts.google.com'] });
    if (!payload.email || payload.email_verified !== true) return null;
    return { email: String(payload.email).toLowerCase(), firstName: String(payload.given_name || payload.name || 'Customer').slice(0, 50), lastName: String(payload.family_name || '').slice(0, 50) };
  } catch {
    return null;
  }
}

const googleRoutes: FastifyPluginAsync = async (fastify: any) => {
  const auth = new AuthService(fastify);
  const db = () => fastify.prisma;

  fastify.get('/auth/options', async () => ({ google: googleClientId() || null, emailCode: emailCodesOn(), phoneCode: phoneSignInConfig() }));

  fastify.post('/auth/google', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: z.object({ body: z.object({ credential: z.string().min(1).max(4096) }) }) as any,
  }, async (request: any, reply: any) => {
    const refuse = (code: number, message: string) => reply.status(code).send({ statusCode: code, error: 'Error', message });
    const person = await googlePerson(request.body.credential);
    if (!person) return refuse(401, 'Google sign-in did not work. Please try again.');

    let user = await db().user.findUnique({ where: { email: person.email } });
    if (user) {
      if (user.role !== 'CUSTOMER') return refuse(403, 'Store, rider and admin accounts sign in with a password');
      // A password account with an unproven address may have been opened by someone else: do not join the two.
      if (user.passwordHash !== '!' && !user.emailVerified) return refuse(403, 'This email already has a password. Sign in with your phone or email and password.');
      if (user.status !== 'ACTIVE') return refuse(403, 'Account is not active');
    } else {
      user = await db().user.create({
        data: { ...person, passwordHash: '!', role: 'CUSTOMER', status: 'ACTIVE', emailVerified: true, cart: { create: {} }, loyaltyAccount: { create: {} } },
      });
    }
    await db().user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await auth.generateTokens({ id: user.id, email: user.email, role: user.role });
    const { id, email, phone, firstName, lastName, role, status } = user;
    return { user: { id, email, phone, firstName, lastName, role, status }, ...tokens };
  });

  // Google gives no phone number, and the rider needs one.
  fastify.post('/auth/me/phone', {
    preHandler: [fastify.authenticate],
    schema: z.object({ body: z.object({ phone: z.string().trim().max(20) }) }) as any,
  }, async (request: any, reply: any) => {
    const refuse = (message: string) => reply.status(400).send({ statusCode: 400, error: 'Bad Request', message });
    const forms = phoneForms(request.body.phone);
    if (!forms.length) return refuse('Enter a 10-digit mobile number');
    const me = await db().user.findUnique({ where: { id: request.user.id }, select: { phone: true } });
    if (me?.phone) return refuse('Your account already has a phone number');
    if (await db().user.findFirst({ where: { phone: { in: forms } }, select: { id: true } })) return refuse('That number is used by another account');
    await db().user.update({ where: { id: request.user.id }, data: { phone: forms[0] } });
    return { phone: forms[0] };
  });

  fastify.get('/admin/google', { preHandler: [fastify.requireAdmin] }, async () => ({ clientId: googleClientId() }));

  fastify.put('/admin/google', {
    preHandler: [fastify.requireAdmin],
    schema: z.object({ body: z.object({ clientId: z.string().trim().max(200).regex(/^$|^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/, 'a client ID ends in .apps.googleusercontent.com') }) }) as any,
  }, async (request: any) => {
    writeFileSync(`${file()}.tmp`, JSON.stringify(request.body), { mode: 0o600 });
    renameSync(`${file()}.tmp`, file());
    fastify.log.warn({ admin: request.user.id }, 'Google sign-in client ID was changed');
    return request.body;
  });
};

export default googleRoutes;
