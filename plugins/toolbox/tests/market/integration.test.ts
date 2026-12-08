import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mountMarketRoutes, type MarketHost } from '../../src/market/routes';
import { setRequestGateSource } from '../../src/market/http';
import { isMarketItself } from '../../src/market/client/market-data';

describe('local market Host integration', () => {
  let directory: string;
  let server: Server;
  let origin: string;
  let dispose: () => void;
  let restoreGate: ReturnType<typeof setRequestGateSource>;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'dsh-local-market-integration-'));
    await writeFile(join(directory, 'package.json'), JSON.stringify({ dependencies: {} }));
    await mkdir(join(directory, '.dsh-market'));
    await writeFile(join(directory, '.dsh-market/state.json'), '{"upstream":"untouched"}');
    const routes = new Map<string, Parameters<MarketHost['webServer']['register']>[0]>();
    const host: MarketHost = {
      webServer: {
        register(route) {
          routes.set(route.path, route);
          return () => {
            routes.delete(route.path);
          };
        },
      },
      loader: { entries: () => [] },
      plugin: () => ({ await: async () => undefined, dispose: async () => undefined }),
    };
    restoreGate = setRequestGateSource(
      () => (request) => (request.headers.cookie === 'test-session=authorized' ? undefined : 401),
    );
    dispose = mountMarketRoutes(host, {
      profile: 'market-fixture',
      profileDirectory: directory,
      region: 'global',
      allowRestart: false,
    });
    server = createServer((request, response) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname;
      const route = routes.get(path);
      if (!route) {
        response.writeHead(404).end();
        return;
      }
      void Promise.resolve(route.handler(request, response)).catch(() =>
        response.writeHead(500).end(),
      );
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server address missing');
    origin = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    dispose?.();
    setRequestGateSource(restoreGate);
    if (server) {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await rm(directory, { recursive: true, force: true });
  });

  it('requires Host authentication and exposes only the local versioned routes', async () => {
    const path = '/dsh-local-market/api/v1/capabilities';
    expect((await fetch(origin + path)).status).toBe(401);
    const response = await fetch(origin + path, { headers: { cookie: 'test-session=authorized' } });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      schema: 'dsh-local-market/update-api/v1',
      profile: 'market-fixture',
      runtime: 'web',
      marketVersion: '0.1.16',
      features: { update: true, restart: false },
      endpoints: { updates: '/dsh-local-market/api/v1/updates' },
    });
    expect((await fetch(origin + '/dsh-market/api/v1/capabilities')).status).toBe(404);
    expect((await fetch(origin + '/dsh-local-market/self-uninstall')).status).toBe(404);
  });

  it('persists favorites only in the local namespace and refuses cross-origin writes', async () => {
    const url = 'https://github.com/example/community-plugin';
    const request = (requestOrigin: string, favorited: boolean) =>
      fetch(origin + '/dsh-local-market/favorite', {
        method: 'POST',
        headers: {
          cookie: 'test-session=authorized',
          origin: requestOrigin,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ url, favorited }),
      });
    expect((await request('https://untrusted.example', true)).status).toBe(403);
    expect((await request(origin, true)).status).toBe(200);
    const installed = await fetch(origin + '/dsh-local-market/installed', {
      headers: { cookie: 'test-session=authorized' },
    });
    expect(await installed.json()).toMatchObject({ favorites: [url] });
    const local = JSON.parse(
      await readFile(join(directory, '.dsh-local-market/state.json'), 'utf8'),
    );
    expect(local.favorites).toEqual([url]);
    expect(await readFile(join(directory, '.dsh-market/state.json'), 'utf8')).toBe(
      '{"upstream":"untouched"}',
    );
    expect(await (await request(origin, false)).json()).toMatchObject({ favorites: [] });
  });

  it('removes its HTTP registrations when unloaded', async () => {
    dispose();
    expect((await fetch(origin + '/dsh-local-market/api/v1/capabilities')).status).toBe(404);
  });
});

it('treats the original catalog market as a separate plugin rather than a self-update', () => {
  expect(isMarketItself({ name: 'dsh-market', npm: 'dshmarket' })).toBe(false);
  expect(isMarketItself({ name: 'local-market', npm: '@dsh-local/dsh-opc-tools' })).toBe(true);
});
