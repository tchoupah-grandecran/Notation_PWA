import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';

export default function localApi() {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      const { root, mode } = server.config;
      Object.assign(process.env, loadEnv(mode, root, ''));

      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        const base = path.join(root, 'api', url.pathname);
        const file = [`${base}.js`, path.join(base, 'index.js')].find((f) => fs.existsSync(f));
        if (!file) return next();

        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (data) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); };
        res.send = (data) => (typeof data === 'object' && !Buffer.isBuffer(data) ? res.json(data) : res.end(data));
        res.redirect = (to) => { res.writeHead(307, { Location: to }); res.end(); };

        try {
          req.query = Object.fromEntries(url.searchParams);
          req.cookies = Object.fromEntries((req.headers.cookie || '').split('; ').filter(Boolean)
            .map((c) => [c.split('=')[0], c.slice(c.indexOf('=') + 1)]));
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const raw = Buffer.concat(chunks).toString();
          req.body = raw && req.headers['content-type']?.includes('application/json') ? JSON.parse(raw) : raw;
          const { default: handler } = await server.ssrLoadModule(file);
          await handler(req, res);
        } catch (error) {
          console.error(error);
          if (!res.writableEnded) res.status(500).json({ error: error.message });
        }
      });
    },
  };
}