import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-host-webserver';

const webRoot = fileURLToPath(new URL('./web/', import.meta.url));
export const webPath = '/plugins/toolbox';
const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
};

export function registerWeb(ctx: Context, root = webRoot): void {
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'prefix',
      path: webPath,
      async handler(req, res) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405, { Allow: 'GET, HEAD' }).end();
          return;
        }
        let pathname: string;
        try {
          pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
        } catch {
          res.writeHead(400).end();
          return;
        }
        if (pathname === webPath) {
          res.writeHead(308, { Location: `${webPath}/` }).end();
          return;
        }
        const relative = pathname.slice(webPath.length + 1) || 'index.html';
        const file = resolve(root, relative);
        if (!file.startsWith(`${resolve(root)}${sep}`)) {
          res.writeHead(403).end();
          return;
        }
        try {
          const body = await readFile(file);
          res.writeHead(200, {
            'Content-Type': mimeTypes[extname(file)] ?? 'application/octet-stream',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-store',
          });
          res.end(req.method === 'HEAD' ? undefined : body);
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          res.writeHead(code === 'ENOENT' || code === 'EISDIR' ? 404 : 500).end();
        }
      },
    }),
  );
}
