// "Sign in with an email code": free passwordless sign-in for customers. No SMS is needed, so there is no per-message cost.
// Mail goes out through any SMTP account set in the server environment (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM).
// Off until SMTP_HOST is set. Codes live in memory for 10 minutes (one server process), are stored only as a hash and can be tried 5 times.
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import nodemailer, { type Transporter } from 'nodemailer';
import { z } from 'zod';
import { AuthService } from './service.js';

const TEN_MINUTES = 10 * 60_000;
type Pending = { hash: string; expires: number; tries: number; plain?: string };
const pending = new Map<string, Pending>();
// When codes were sent to each address, kept even after a code is used up or locked, so asking again stays limited.
const sentLog = new Map<string, number[]>();

export const emailCodesOn = () => Boolean(process.env.SMTP_HOST) || process.env.NODE_ENV === 'test';
const hashOf = (email: string, code: string) => createHash('sha256').update(`${process.env.JWT_SECRET || 'dev'}|${email}|${code}`).digest();

let transport: Transporter | undefined;
async function sendMail(to: string, code: string, appName: string) {
  if (process.env.NODE_ENV === 'test') return;
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject: `${code} is your ${appName} sign-in code`,
    text: `Your ${appName} sign-in code is ${code}.\n\nIt works for 10 minutes. If you did not ask for it, ignore this email: nobody can sign in without the code.`,
    html: `<p>Your ${appName} sign-in code is</p><p style="font-size:28px;letter-spacing:6px"><b>${code}</b></p><p>It works for 10 minutes. If you did not ask for it, ignore this email: nobody can sign in without the code.</p>`,
  });
}

const emailSchema = z.string().trim().toLowerCase().email().max(120);

const emailCodeRoutes: FastifyPluginAsync = async (fastify: any) => {
  const auth = new AuthService(fastify);
  const db = () => fastify.prisma;
  const refuse = (reply: any, code: number, message: string) => reply.status(code).send({ statusCode: code, error: 'Error', message });
  // Old entries are dropped so the map cannot grow without limit.
  setInterval(() => { const now = Date.now(); for (const [k, v] of pending) if (v.expires < now) pending.delete(k); for (const [k, v] of sentLog) if (v.every(t => now - t > 3_600_000)) sentLog.delete(k); }, 60_000).unref();

  fastify.post('/auth/code/request', {
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    schema: z.object({ body: z.object({ email: emailSchema }) }) as any,
  }, async (request: any, reply: any) => {
    if (!emailCodesOn()) return refuse(reply, 503, 'Email codes are not switched on yet. Please sign in with your password.');
    const email: string = request.body.email;
    const now = Date.now();
    const sends = (sentLog.get(email) ?? []).filter(t => now - t < 3_600_000);
    if (sends.length && now - sends[sends.length - 1] < 60_000) return refuse(reply, 429, 'A code was just sent. Please wait a minute before asking again.');
    if (sends.length >= 5) return refuse(reply, 429, 'Too many codes for this email. Please try again in an hour.');
    const code = String(randomInt(100000, 1000000));
    sentLog.set(email, [...sends, now]);
    pending.set(email, { hash: hashOf(email, code).toString('hex'), expires: now + TEN_MINUTES, tries: 0, ...(process.env.NODE_ENV === 'test' ? { plain: code } : {}) });
    try {
      await sendMail(email, code, process.env.APP_NAME || 'OORILO');
    } catch (error) {
      pending.delete(email);
      fastify.log.error({ err: error }, 'could not send the sign-in code');
      return refuse(reply, 502, 'We could not send the email. Please try again in a moment.');
    }
    // Same answer whether or not the address has an account.
    return { sent: true, expiresInMinutes: 10 };
  });

  fastify.post('/auth/code/verify', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: z.object({ body: z.object({ email: emailSchema, code: z.string().trim().regex(/^\d{6}$/), firstName: z.string().trim().min(1).max(50).optional() }) }) as any,
  }, async (request: any, reply: any) => {
    const { email, code, firstName } = request.body as { email: string; code: string; firstName?: string };
    const entry = pending.get(email);
    if (!entry || entry.expires < Date.now()) { pending.delete(email); return refuse(reply, 400, 'That code has expired. Ask for a new one.'); }
    entry.tries += 1;
    const right = timingSafeEqual(Buffer.from(entry.hash, 'hex'), hashOf(email, code));
    if (!right) {
      if (entry.tries >= 5) { pending.delete(email); return refuse(reply, 400, 'Too many wrong codes. Ask for a new one.'); }
      return refuse(reply, 400, 'That code is not right. Check it and try again.');
    }
    pending.delete(email);

    let user = await db().user.findUnique({ where: { email } });
    let isNew = false;
    if (user) {
      if (user.role !== 'CUSTOMER') return refuse(reply, 403, 'Store, rider and admin accounts sign in with a password');
      if (user.status === 'SUSPENDED' || user.status === 'INACTIVE') return refuse(reply, 403, 'Account is not active');
      // The email is now proven. A password set before that proof may have been set by someone else, so it is cancelled.
      if (user.passwordHash !== '!' && !user.emailVerified) {
        await db().user.update({ where: { id: user.id }, data: { passwordHash: '!' } });
        await auth.logoutAll(user.id);
      }
      if (user.status !== 'ACTIVE' || !user.emailVerified) user = await db().user.update({ where: { id: user.id }, data: { status: 'ACTIVE', emailVerified: true } });
    } else {
      isNew = true;
      const name = (firstName || email.split('@')[0].replace(/[^a-zA-Z]+/g, ' ').trim() || 'Customer').slice(0, 50);
      user = await db().user.create({
        data: { email, firstName: name, lastName: '', passwordHash: '!', role: 'CUSTOMER', status: 'ACTIVE', emailVerified: true, cart: { create: {} }, loyaltyAccount: { create: {} } },
      });
    }
    await db().user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await auth.generateTokens({ id: user.id, email: user.email, role: user.role });
    const { id, phone, firstName: fn, lastName, role, status } = user;
    return { user: { id, email: user.email, phone, firstName: fn, lastName, role, status }, isNew, ...tokens };
  });

  // Only the tests may read a code back.
  if (process.env.NODE_ENV === 'test') {
    fastify.get('/auth/code/_last', async (request: any) => ({ code: pending.get(String(request.query.email).toLowerCase())?.plain ?? null }));
  }
};

export default emailCodeRoutes;
