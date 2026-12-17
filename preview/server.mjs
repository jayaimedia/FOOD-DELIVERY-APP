// Demo preview: one address serves the apps (/), the admin (/admin/) and the API (/api).
// The database is rebuilt with sample data on every start, so nothing here is permanent.
import { createServer, request } from 'node:http';
import { createReadStream, existsSync, rmSync, statSync } from 'node:fs';
import { execSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const backend = join(root, 'apps', 'backend');
const password = process.env.PREVIEW_PASSWORD;
if (!password || password.length < 10) {
  console.error('Set PREVIEW_PASSWORD (10+ characters). The preview is reachable by anyone with the link.');
  process.exit(1);
}

const db = join(tmpdir(), 'oorilo-preview.db');
rmSync(db, { force: true });
process.env.DATABASE_URL = `file:${db.split(sep).join('/')}`;
const run = command => execSync(command, { cwd: backend, stdio: 'inherit' });
run('npx prisma migrate deploy');
run('npx tsx prisma/seed.ts');

// Replace the well-known seed passwords before the server accepts any request.
const require = createRequire(join(backend, 'package.json'));
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(password, 12);
await prisma.user.updateMany({ data: { passwordHash } });
// DEMO=1 adds many stores and 1000 orders for trying the screens with realistic lists.
if (process.env.DEMO === '1') {
  const { addDemoData } = await import('./demo-data.mjs');
  await addDemoData(prisma, passwordHash);
}
await prisma.$disconnect();

const API_PORT = Number(process.env.API_PORT || 4100);
const api = spawn(process.execPath, ['dist/index.js'], {
  cwd: backend,
  stdio: 'inherit',
  env: { ...process.env, PORT: String(API_PORT), HOST: '127.0.0.1', NODE_ENV: 'production', TRUST_PROXY: 'true', ENABLE_DOCS: 'true' },
});
api.on('exit', code => process.exit(code ?? 1));

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

createServer((req, res) => {
  if (req.url.startsWith('/api/') || req.url.startsWith('/docs')) {
    // Reset codes are never delivered and can be guessed, so the routes stay closed here.
    let asked;
    try { asked = decodeURIComponent(req.url); } catch { res.writeHead(400); return res.end(); }
    if (/(forgot|reset)-password/i.test(asked)) { res.writeHead(404); return res.end(); }
    // Rate limits key on this header, so a visitor must not be able to choose it.
    // Behind our own proxy (BEHIND_PROXY) the header already holds the visitor's address.
    if (process.env.BEHIND_PROXY !== '1') req.headers['x-forwarded-for'] = req.headers['cf-connecting-ip'] || req.socket.remoteAddress;
    const proxy = request({ host: '127.0.0.1', port: API_PORT, path: req.url, method: req.method, headers: req.headers }, up => {
      res.writeHead(up.statusCode, up.headers);
      up.pipe(res);
    });
    proxy.on('error', () => { res.writeHead(503); res.end('Starting, try again'); });
    return req.pipe(proxy);
  }
  // Same page protections as the production proxy (infrastructure/Caddyfile).
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://nominatim.openstreetmap.org; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
  let path = req.url.split('?')[0];
  if (path === '/admin') { res.writeHead(302, { Location: '/admin/' }); return res.end(); }
  const admin = path.startsWith('/admin/');
  const dir = join(root, 'apps', admin ? 'admin' : 'web', 'dist');
  if (admin) path = path.slice('/admin'.length);
  let file = join(dir, normalize(path));
  if (!file.startsWith(dir) || !existsSync(file) || statSync(file).isDirectory()) file = join(dir, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'X-Robots-Tag': 'noindex' });
  createReadStream(file).pipe(res);
}).listen(Number(process.env.PORT || 8080), process.env.HOST || '0.0.0.0', () => console.log('Preview ready'));
