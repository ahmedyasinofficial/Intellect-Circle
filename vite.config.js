import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { buildSiteSeo } from './lib/build-site-seo.js';

const aliases = {
  'restricted-users': { name: 'auth' },
  'activity-log': { name: 'analytics', action: 'activity-log' },
  'setup-db': { name: 'settings', action: 'setup-db' }
};
const routes = new Set([
  'get-data', 'auth', 'analytics', 'certificates', 'content', 'media',
  'settings', 'submissions', 'chatbot', 'gemini', 'tts'
]);

async function readBody(req) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return undefined;
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 4_500_000) throw new Error('Request is too large.');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : undefined;
}

function localApi() {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        if (!url.pathname.startsWith('/api/')) return next();
        const route = url.pathname.slice(5);
        const alias = aliases[route];
        const name = alias?.name || route;
        if (!routes.has(name)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'API route not found.' }));
        }

        void (async () => {
          req.query = Object.fromEntries(url.searchParams);
          if (alias?.action) req.query.action = alias.action;
          res.status = code => { res.statusCode = code; return res; };
          res.json = value => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(value));
          };
          res.send = value => res.end(value);

          try {
            req.body = await readBody(req);
          } catch (error) {
            return res.status(400).json({ error: error.message });
          }

          try {
            const filePath = resolve(server.config.root, 'api', `${name}.js`);
            const moduleUrl = pathToFileURL(filePath);
            moduleUrl.searchParams.set('t', String(statSync(filePath).mtimeMs));
            const { default: handler } = await import(moduleUrl.href);
            await handler(req, res);
          } catch (error) {
            console.error('Local API failed:', error.message);
            if (!res.headersSent) res.status(500).json({ error: 'Local API request failed.' });
          }
        })();
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (/^(?:SUPABASE_|VITE_SUPABASE_|SMTP_|DATABASE_URL$|POSTGRES_URL$|GEMINI_|ELEVENLABS_)/.test(key)) {
      process.env[key] ??= value;
    }
  }
  return {
    plugins: [react(), localApi(), buildSiteSeo()],
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', `${resolve('dist')}/**`, '**/data/private/**', '**/supabase/**']
      }
    }
  };
});
