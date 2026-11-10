import type { Context } from '@deepseek-ai/cordis';
import {
  clientRequestSchema,
  type ConnectionFetchRoute,
  type ConnectionRpcHandlerResult,
} from '@deepseek-ai/dsh-client-connection';
import { isTokenScanOptions, scanHostTokenLogs } from './token-scan-host.js';

const routePath = '/api/toolbox/token-scan';
const endpoint = 'toolbox/token-scan';

function response(rpcId: string, result: ConnectionRpcHandlerResult): Response {
  return Response.json({ type: 'server-response', rpcId, result });
}

const route: ConnectionFetchRoute = {
  path: routePath,
  methods: ['POST'],
  requestBody: 'buffered',
  async fetch(request) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return new Response('body is not JSON', { status: 400 });
    }
    const parsed = clientRequestSchema.safeParse(body);
    if (!parsed.success) return new Response('invalid RPC request', { status: 400 });

    const { rpcId, method, payload } = parsed.data;
    if (method !== endpoint) {
      return response(rpcId, {
        ok: false,
        error: { code: 'not-found', message: '未知的工具箱 API。', details: {} },
      });
    }
    if (!isTokenScanOptions(payload)) {
      return response(rpcId, {
        ok: false,
        error: { code: 'invalid-arguments', message: '统计区间参数无效。', details: {} },
      });
    }
    if (request.signal.aborted) {
      return response(rpcId, {
        ok: false,
        error: { code: 'cancelled', message: '扫描请求已取消。', details: {} },
      });
    }
    try {
      const result = await scanHostTokenLogs(payload);
      if (request.signal.aborted) {
        return response(rpcId, {
          ok: false,
          error: { code: 'cancelled', message: '扫描请求已取消。', details: {} },
        });
      }
      return response(rpcId, { ok: true, value: result });
    } catch {
      return response(rpcId, {
        ok: false,
        error: {
          code: 'token-scan-failed',
          message: 'Host 扫描失败，请检查本机日志目录和 SQLite 读取支持。',
          details: {},
        },
      });
    }
  },
};

export function registerTokenScanRpc(ctx: Context): void {
  ctx.effect(() => ctx.connection.fetch.register(route));
}
