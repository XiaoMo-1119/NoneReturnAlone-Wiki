import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localDesignHubApi(): Plugin {
  const publicDir = path.resolve(process.cwd(), 'public');

  const ensureSafePath = (relPath: string): string | null => {
    const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.includes('..')) return null;
    const fullPath = path.resolve(publicDir, normalized);
    if (!fullPath.startsWith(publicDir)) return null;
    return fullPath;
  };

  return {
    name: 'local-design-hub-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/local/')) return next();

        if (req.method === 'GET' && req.url === '/api/local/status') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ available: true, mode: 'local' }));
          return;
        }

        if (req.method === 'POST' && req.url === '/api/local/save-bundle') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body) as {
                textFiles?: Array<{ path: string; content: string }>;
                binaryFiles?: Array<{ path: string; base64: string }>;
                deleteFiles?: string[];
              };

              const written: string[] = [];

              for (const file of payload.textFiles ?? []) {
                const target = ensureSafePath(file.path);
                if (!target) continue;
                fs.mkdirSync(path.dirname(target), { recursive: true });
                fs.writeFileSync(target, file.content, 'utf8');
                written.push(file.path);
              }

              for (const bin of payload.binaryFiles ?? []) {
                const target = ensureSafePath(bin.path);
                if (!target) continue;
                fs.mkdirSync(path.dirname(target), { recursive: true });
                const buf = Buffer.from(bin.base64, 'base64');
                fs.writeFileSync(target, buf);
                written.push(bin.path);
              }

              for (const delPath of payload.deleteFiles ?? []) {
                const target = ensureSafePath(delPath);
                if (target && fs.existsSync(target)) {
                  fs.unlinkSync(target);
                }
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, written }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  ok: false,
                  error: err instanceof Error ? err.message : 'Save failed',
                })
              );
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localDesignHubApi()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
