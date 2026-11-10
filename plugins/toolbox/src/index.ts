import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-connection';
import { toolboxTools } from './tool.js';
import { registerTokenScanRpc } from './token-scan-rpc.js';
import { registerWeb, webPath } from './web.js';

export const name = 'local-opc-tools';
export const inject = ['tools'];

export function apply(ctx: Context): void {
  for (const tool of toolboxTools) {
    ctx.tools.register(tool);
    console.info(`[${name}] registered ${tool.name}`);
  }
  ctx.inject(['webServer'], (webCtx) => {
    registerWeb(webCtx);
    console.info(`[${name}] Web workbench: ${webPath}/`);
  });
  ctx.inject(['connection', 'webServer'], (connectionCtx) => registerTokenScanRpc(connectionCtx));
}
