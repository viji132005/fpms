import 'dotenv/config';
import express, { type ErrorRequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';

const dev = process.argv.includes('--dev') && process.env.NODE_ENV !== 'production';
process.env.NODE_ENV = dev ? 'development' : 'production';
const dist = path.join(import.meta.dirname, 'dist');
const index = path.join(dist, 'index.html');
if (!dev && !fs.existsSync(index)) throw Error('Missing production build. Run npm run build first.');
const flag = process.argv.findIndex(a => a === '--port' || a === '-p');
const port = Number(flag >= 0 ? process.argv[flag + 1] : process.env.PORT || process.env.DEFAULT_APP_PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port');
const origin = process.env.FPMS_ORIGIN;
if (!dev && (!origin || !origin.startsWith('https://') || new URL(origin).origin !== origin)) {
  throw Error('Set FPMS_ORIGIN to your HTTPS origin with no trailing slash.');
}

const { apiRouter } = await import('./src/server/routes.ts');
const { Conflict } = await import('./src/server/db.ts');
const app = express();
app.disable('x-powered-by');
if (process.env.FPMS_TRUST_LOOPBACK === 'true') app.set('trust proxy', 'loopback');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (!dev) res.set('Content-Security-Policy', "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; frame-src 'self' blob:");
  next();
});
app.get('/api/health', (_, res) => res.json({ status: 'healthy' }));
app.use('/api', (req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    const expected = dev ? 'http://' + req.get('host') : origin;
    if (req.get('sec-fetch-site') === 'cross-site' || (req.get('origin') && req.get('origin') !== expected)) {
      return res.status(403).json({ error: 'Use the official portal address.' });
    }
    if (req.headers['content-length'] && req.headers['content-length'] !== '0' && !req.is('application/json')) {
      return res.status(415).json({ error: 'Expected JSON.' });
    }
  }
  next();
}, cookieParser(), express.json({ limit: '24mb' }), apiRouter,
  (_, res) => res.status(404).json({ error: 'Unknown API endpoint.' }));
app.get('/mit_logo.webp', (_, res) => res.sendFile(path.join(import.meta.dirname, 'public/mit_logo.webp')));
if (dev) {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  app.use(express.static(dist, { index: false, redirect: false }));
  app.get('*', (req, res) => {
    if (req.path.split('/').some(p => p.startsWith('.')) || path.extname(req.path) || !req.accepts('html')) return res.sendStatus(404);
    res.set('Cache-Control', 'no-cache').sendFile(index);
  });
}
const errors: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error instanceof Conflict ? 409 : [400, 413, 415].includes(error.status) ? error.status : 500;
  if (status === 500) console.error(req.method, req.path, error.name, error.code);
  res.status(status).json({ error: status === 409 ? error.message : status === 413 ? 'Upload too large.' :
    status === 500 ? 'Unable to complete this request.' : 'Invalid request body.' });
};
app.use(errors);
app.listen(port, dev ? '127.0.0.1' : process.env.HOST || '127.0.0.1', () => console.log('FPMS listening on port', port));
