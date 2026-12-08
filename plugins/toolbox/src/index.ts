import { TOOLBOX_ENTRY } from './market/identity.js';
import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-client-connection';
import type {} from '@deepseek-ai/dsh-session-projection';
import { toolboxTools } from './tool.js';
import { toolboxContextTimelineProjection } from './context-timeline-projection.js';
import { registerTokenScanRpc } from './token-scan-rpc.js';
import z from '@deepseek-ai/schemastery';
import { registerMarket, Config as MarketSchema } from './market/host.js';
import type { Config as MarketConfig } from './market/host.js';
import { registerWeb, webPath } from './web.js';

export const name = TOOLBOX_ENTRY;
export const inject = ['tools'];

export interface Config {
  market?: MarketConfig;
}

export const Config: ReturnType<typeof z.any<Config>> = z.object({
  market: MarketSchema.extra('default', undefined),
});

export function apply(ctx: Context, config?: Config): void {
  registerMarket(ctx, config?.market);
  for (const tool of toolboxTools) {
    ctx.tools.register(tool);
    console.info(`[${name}] registered ${tool.name}`);
  }
  ctx.inject(['webServer'], (webCtx) => {
    registerWeb(webCtx);
    console.info(`[${name}] Web workbench: ${webPath}/`);
  });
  ctx.inject(['connection', 'webServer'], (connectionCtx) => registerTokenScanRpc(connectionCtx));
  ctx.inject(['sessionProjections'], (projectionCtx) => {
    ctx.effect(async () => {
      // Older supported registries return a callable disposer; newer ones return a handle.
      const registration = (await projectionCtx.sessionProjections.register(
        toolboxContextTimelineProjection,
      )) as unknown as (() => void) | { dispose(): Promise<void> };
      return async () => {
        if (typeof registration === 'function') registration();
        else await registration.dispose();
      };
    }, 'toolbox context timeline projection');
  });
}
