import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Context } from '@deepseek-ai/cordis';
import type { WebRoute } from '@deepseek-ai/dsh-host-webserver';
import { expect, it, vi } from 'vitest';
import { registerWeb } from '../src/web.js';

it('serves only the packaged workbench, handles HEAD and registers cleanup', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-toolbox-web-'));
  let route: WebRoute;
  let cleanup: unknown;
  const dispose = vi.fn();
  const ctx = {
    webServer: {
      register(value: WebRoute) {
        route = value;
        return dispose;
      },
    },
    effect(callback: () => unknown) {
      cleanup = callback();
    },
  } as unknown as Context;
  async function request(url: string, method = 'GET') {
    const res = { writeHead: vi.fn().mockReturnThis(), end: vi.fn() };
    await route.handler({ url, method } as IncomingMessage, res as unknown as ServerResponse);
    return res;
  }
  try {
    await writeFile(join(root, 'index.html'), '<h1>Toolbox</h1>');
    registerWeb(ctx, root);
    const ok = await request('/plugins/toolbox/');
    expect(ok.writeHead).toHaveBeenCalledWith(
      200,
      expect.objectContaining({ 'Content-Type': 'text/html; charset=utf-8' }),
    );
    expect(ok.end.mock.calls[0]?.[0].toString()).toBe('<h1>Toolbox</h1>');
    const head = await request('/plugins/toolbox/', 'HEAD');
    expect(head.end).toHaveBeenCalledWith(undefined);
    expect((await request('/plugins/toolbox')).writeHead).toHaveBeenCalledWith(308, {
      Location: '/plugins/toolbox/',
    });
    expect((await request('/plugins/toolbox/missing.js')).writeHead).toHaveBeenCalledWith(404);
    expect((await request('/plugins/toolbox/%2e%2e%2fsecret')).writeHead).toHaveBeenCalledWith(403);
    expect((await request('/plugins/toolbox/%ZZ')).writeHead).toHaveBeenCalledWith(400);
    expect((await request('/plugins/toolbox/', 'POST')).writeHead).toHaveBeenCalledWith(405, {
      Allow: 'GET, HEAD',
    });
    expect(cleanup).toBe(dispose);
  } finally {
    await rm(root, { recursive: true });
  }
});
