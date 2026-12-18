// "Sign in with a phone code", sent by Firebase (Google sends and checks the SMS, so we need no SMS provider or DLT of our own).
// Off until FIREBASE_PROJECT_ID, FIREBASE_WEB_API_KEY and FIREBASE_APP_ID are set in the server environment. None of them is secret:
// the web app needs them anyway. The server only checks that the Firebase token is genuine; it holds no Firebase private key.
import { createLocalJWKSet, createRemoteJWKSet, jwtVerify } from 'jose';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { AuthService } from './service.js';
import { phoneForms } from './phone.js';

const projectId = () => process.env.FIREBASE_PROJECT_ID || '';

/** What the web app needs to start Firebase, or null while phone sign-in is off. */
export function phoneSignInConfig() {
  const apiKey = process.env.FIREBASE_WEB_API_KEY, appId = process.env.FIREBASE_APP_ID;
  if (!projectId() || !apiKey || !appId) return null;
  return { apiKey, appId, projectId: projectId(), authDomain: process.env.FIREBASE_AUTH_DOMAIN || `${projectId()}.firebaseapp.com` };
}

// The tests sign their own tokens; everywhere else only Firebase's published keys count.
const keys = process.env.NODE_ENV === 'test' && process.env.FIREBASE_TEST_JWKS
  ? createLocalJWKSet(JSON.parse(process.env.FIREBASE_TEST_JWKS))
  : createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

/** The Indian mobile number Firebase has just checked by SMS, or null if the token is not a genuine, fresh one made for this project. */
export async function firebasePhone(idToken: string): Promise<string | null> {
  const project = projectId();
  if (!project) return null;
  try {
    const { payload } = await jwtVerify(idToken, keys, { audience: project, issuer: `https://securetoken.google.com/${project}` });
    if ((payload.firebase as any)?.sign_in_provider !== 'phone') return null;
    // A code was entered in the last 10 minutes: an old token that leaked is no good.
    if (typeof payload.auth_time !== 'number' || Date.now() / 1000 - payload.auth_time > 600) return null;
    const match = /^\+91([6-9]\d{9})$/.exec(String(payload.phone_number || ''));
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

const firebasePhoneRoutes: FastifyPluginAsync = async (fastify: any) => {
  const auth = new AuthService(fastify);
  const db = () => fastify.prisma;
  const refuse = (reply: any, code: number, message: string) => reply.status(code).send({ statusCode: code, error: 'Error', message });

  fastify.post('/auth/phone', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: z.object({ body: z.object({ idToken: z.string().min(1).max(4096), firstName: z.string().trim().min(1).max(50).optional() }) }) as any,
  }, async (request: any, reply: any) => {
    if (!projectId()) return refuse(reply, 503, 'Phone sign-in is not switched on yet. Please use an email code or password.');
    const local = await firebasePhone(request.body.idToken);
    if (!local) return refuse(reply, 401, 'Phone sign-in did not work. Please try again.');

    let user = await db().user.findFirst({ where: { phone: { in: phoneForms(local) } } });
    let isNew = false;
    if (user) {
      if (user.role !== 'CUSTOMER') return refuse(reply, 403, 'Store, rider and admin accounts sign in with a password');
      if (user.status === 'SUSPENDED' || user.status === 'INACTIVE') return refuse(reply, 403, 'Account is not active');
      // The number is now proven. A password set before that proof may have been set by someone else, so it is cancelled.
      if (user.passwordHash !== '!' && !user.phoneVerified) {
        await db().user.update({ where: { id: user.id }, data: { passwordHash: '!' } });
        await auth.logoutAll(user.id);
      }
      if (user.status !== 'ACTIVE' || !user.phoneVerified) user = await db().user.update({ where: { id: user.id }, data: { status: 'ACTIVE', phoneVerified: true } });
    } else {
      isNew = true;
      // An account needs an email address. Until the customer adds a real one, this reserved address (it can never receive mail) stands in.
      user = await db().user.create({
        data: {
          email: `${local}@phone.oorilo.invalid`, phone: local, firstName: (request.body.firstName || 'Customer').slice(0, 50), lastName: '',
          passwordHash: '!', role: 'CUSTOMER', status: 'ACTIVE', phoneVerified: true, cart: { create: {} }, loyaltyAccount: { create: {} },
        },
      });
    }
    await db().user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await auth.generateTokens({ id: user.id, email: user.email, role: user.role });
    const { id, email, phone, firstName, lastName, role, status } = user;
    return { user: { id, email, phone, firstName, lastName, role, status }, isNew, ...tokens };
  });
};

export default firebasePhoneRoutes;
