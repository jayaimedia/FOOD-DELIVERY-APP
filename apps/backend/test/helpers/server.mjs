// Vitest global setup: a throwaway database (migrated and seeded) and a server on it.
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair } from 'jose';

const root = fileURLToPath(new URL('../..', import.meta.url));
const PORT = Number(process.env.TEST_PORT || 3104);

// Testing against a server that is already running would mean testing against its database.
const assertPortFree = () => new Promise((resolve, reject) => {
  const probe = createServer()
    .once('error', () => reject(new Error(`Port ${PORT} is in use. Set TEST_PORT to a free port.`)))
    .listen(PORT, '0.0.0.0', () => probe.close(resolve));
});

function run(args, env) {
  const r = spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${args.join(' ')} failed:\n${r.stdout}\n${r.stderr}`);
}

export default async function setup({ provide }) {
  await assertPortFree();
  const dir = mkdtempSync(path.join(tmpdir(), 'oorilo-test-'));
  const logFile = path.join(dir, 'server.log');
  // Stands in for Google's signing key.
  const pair = await generateKeyPair('RS256', { extractable: true });
  provide('googleKey', await exportJWK(pair.privateKey));
  // Every value .env could supply is set here: dotenv does not override what is already set.
  const env = {
    ...process.env,
    DATABASE_URL: `file:${path.join(dir, 'test.db').replace(/\\/g, '/')}`,
    PORT: String(PORT),
    HOST: '127.0.0.1',
    NODE_ENV: 'test',
    GOOGLE_TEST_JWKS: JSON.stringify({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'RS256' }] }),
    // Firebase phone sign-in is tested with the same stand-in key. The project and key values here are made up.
    FIREBASE_TEST_JWKS: JSON.stringify({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'RS256' }] }),
    FIREBASE_PROJECT_ID: 'test-project',
    FIREBASE_WEB_API_KEY: 'test-web-key',
    FIREBASE_APP_ID: 'test-app-id',
    JWT_SECRET: 'test-only-secret-not-used-anywhere-else-000',
    JWT_ACCESS_TOKEN_EXPIRY: '15m',
    LOG_LEVEL: 'info',
    // Lets each request name its own client address, so rate limits only bite where a test wants them.
    TRUST_PROXY: 'true',
    RATE_LIMIT_MAX: '100',
    RATE_LIMIT_WINDOW_MS: '60000',
    REGISTER_RATE_LIMIT: '5',
    // Optional services are pointed at a closed port so a test never writes to a real one.
    REDIS_URL: 'redis://127.0.0.1:1',
    MINIO_ENDPOINT: '127.0.0.1',
    MINIO_PORT: '1',
    MEILISEARCH_HOST: 'http://127.0.0.1:1',
    STRIPE_SECRET_KEY: '',
  };

  let server;
  const teardown = async () => {
    if (server && server.exitCode === null) {
      const exited = new Promise((resolve) => server.once('exit', resolve));
      server.kill();
      await exited;
    }
    // Windows can hold the SQLite file for a moment after the process exits.
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };

  try {
    run(['node_modules/prisma/build/index.js', 'migrate', 'deploy'], env);
    run(['--import', 'tsx', 'prisma/seed.ts'], env);

    const out = openSync(logFile, 'w');
    server = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], { cwd: root, env, stdio: ['ignore', out, out] });
    closeSync(out);

    const base = `http://127.0.0.1:${PORT}`;
    const deadline = Date.now() + 45_000;
    for (;;) {
      if (server.exitCode !== null || Date.now() > deadline) {
        throw new Error(`Server did not start:\n${readFileSync(logFile, 'utf8').slice(-3000)}`);
      }
      if (await fetch(`${base}/ready`).then((r) => r.ok, () => false)) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    provide('api', `${base}/api/v1`);
    provide('logFile', logFile);
  } catch (error) {
    await teardown();
    throw error;
  }
  return teardown;
}
