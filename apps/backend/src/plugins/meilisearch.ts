import { Client as MeiliClient } from 'meilisearch';
import { FastifyPluginAsync } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    meili: MeiliClient | null;
  }
}

const meiliPlugin: FastifyPluginAsync = async (fastify) => {
  let meili: MeiliClient | null = null;

  try {
    meili = new MeiliClient({
      host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
      apiKey: process.env.MEILISEARCH_API_KEY || 'quickcart_master_key',
    });

    // Test connection
    try {
      const health = await meili.health();
      fastify.log.info(`✅ Meilisearch connected: ${health.status}`);
    } catch (error) {
      fastify.log.debug({ err: error }, 'Meilisearch health check error (non-fatal)');
      meili = null;
    }
  } catch (error) {
    fastify.log.warn('⚠️ Meilisearch not available, continuing without search');
    meili = null;
  }

  fastify.decorate('meili', meili);

  fastify.addHook('onClose', async () => {
    if (meili) {
      fastify.log.info('📦 Meilisearch client released');
    }
  });
};

export default meiliPlugin;