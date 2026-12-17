import { Client as MinioClient } from 'minio';
import { FastifyPluginAsync } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    minio: MinioClient | null;
  }
}

const minioPlugin: FastifyPluginAsync = async (fastify) => {
  let minio: MinioClient | null = null;
  const bucket = process.env.MINIO_BUCKET || 'quickcart';

  try {
    minio = new MinioClient({
      endPoint: process.env.MINIO_ENDPOINT || 'localhost',
      port: parseInt(process.env.MINIO_PORT || '9000'),
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY || 'quickcart',
      secretKey: process.env.MINIO_SECRET_KEY || 'quickcart_dev_password',
    });

    // Check if bucket exists, create if not
    try {
      const exists = await minio.bucketExists(bucket);
      if (!exists) {
        await minio.makeBucket(bucket, 'us-east-1');
        fastify.log.info(`✅ MinIO bucket "${bucket}" created`);
      } else {
        fastify.log.info(`✅ MinIO bucket "${bucket}" exists`);
      }
    } catch (error) {
      fastify.log.debug({ err: error }, 'MinIO bucket check error (non-fatal)');
      // Don't throw, just set minio to null
      minio = null;
    }
  } catch (error) {
    fastify.log.warn('⚠️ MinIO not available, continuing without object storage');
    minio = null;
  }

  fastify.decorate('minio', minio);

  fastify.addHook('onClose', async () => {
    if (minio) {
      fastify.log.info('📦 MinIO client released');
    }
  });
};

export default minioPlugin;