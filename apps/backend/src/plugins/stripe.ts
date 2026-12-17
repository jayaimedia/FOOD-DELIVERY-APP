import Stripe from 'stripe';
import { FastifyPluginAsync } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    stripe: Stripe | null;
  }
}

const stripePlugin: FastifyPluginAsync = async (fastify) => {
  let stripe: Stripe | null = null;

  try {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (secretKey && secretKey !== 'sk_test_doesnotexist') {
      stripe = new Stripe(secretKey, {
        apiVersion: '2023-10-16',
        typescript: true,
      });
      fastify.log.info('✅ Stripe initialized');
    } else {
      fastify.log.warn('⚠️ Stripe not configured, continuing without payments');
    }
  } catch (error) {
    fastify.log.warn('⚠️ Stripe initialization failed, continuing without payments');
    stripe = null;
  }

  fastify.decorate('stripe', stripe);

  fastify.addHook('onClose', async () => {
    if (stripe) {
      fastify.log.info('📦 Stripe client released');
    }
  });
};

export default stripePlugin;