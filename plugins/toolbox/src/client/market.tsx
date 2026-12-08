import type { Context } from '@deepseek-ai/cordis';
import { useSyncExternalStore } from 'react';
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives';
import { MarketSection } from '../market/client/MarketSection';
import { MarketErrorBoundary } from '../market/client/ErrorBoundary';
import { InstallToast } from '../market/client/InstallToast';
import { createHostNavigation, type HostNavigation } from '../market/client/host-navigation';
import { en, ja, zh } from '../market/client/locales';
import { exportMarketLog } from '../market/client/self-check';
import marketStyles from '../market/client/Market.module.css?inline';

const dictionaries: Record<string, Record<string, string>> = { en, ja, zh };
const defaultLocale = { active: 'zh' };
const requiredControls = ['Menu', 'DisclosureRow', 'Tooltip', 'Toast'] as const;

type LocaleStore = Parameters<typeof MarketSection>[0]['locale'];

export function createMarketPanel(ctx: Context) {
  const controls = primitives as Record<string, unknown>;
  if (requiredControls.some((key) => typeof controls[key] === 'undefined')) return undefined;

  const locale: LocaleStore = {
    subscribe: (listener) =>
      (ctx.get('locale') as LocaleStore | undefined)?.subscribe(listener) ?? (() => {}),
    getSnapshot: () =>
      (ctx.get('locale') as LocaleStore | undefined)?.getSnapshot() ?? defaultLocale,
  };
  const t = (key: string) =>
    dictionaries[locale.getSnapshot().active.slice(0, 2).toLowerCase()]?.[key] ??
    en[key as keyof typeof en] ??
    key;
  const themeStore = {
    subscribe: (listener: () => void) => ctx.on('theme/change', listener),
    getSnapshot: () => ctx.theme.getTheme(),
  };
  const hostNavigation = createHostNavigation();
  ctx.inject(['pluginNavigation'], (scope) => {
    const navigation = scope.get('pluginNavigation') as HostNavigation;
    hostNavigation.attach(navigation);
    scope.effect(() => () => hostNavigation.attach(undefined));
  });

  const slot = 'shell.overlay';
  // The overlay is optional on older DSH clients.
  const slots = ctx.slots as unknown as {
    inject(name: string, register: () => unknown): void;
    register(
      meta: { name: string; id: string; label: () => string },
      view: () => React.ReactNode,
    ): unknown;
  };
  slots.inject(slot, () =>
    slots.register({ name: slot, id: 'toolbox-market-toast', label: () => t('nav') }, () => (
      <InstallToast t={t} />
    )),
  );

  return function ToolboxMarket() {
    useSyncExternalStore(locale.subscribe, locale.getSnapshot);
    return (
      <MarketErrorBoundary
        text={{
          title: t('crashTitle'),
          hint: t('crashHint'),
          reload: t('crashReload'),
          details: t('crashDetails'),
        }}
        actions={
          <button type="button" onClick={() => void exportMarketLog().catch(() => {})}>
            {t('exportLog')}
          </button>
        }
      >
        <style>{marketStyles}</style>
        <MarketSection
          t={t}
          locale={locale}
          theme={ctx.theme}
          themeStore={themeStore}
          hostNavigation={hostNavigation}
        />
      </MarketErrorBoundary>
    );
  };
}

export function shouldRestoreMarket(): boolean {
  try {
    return Boolean(sessionStorage.getItem('dshlm-tab'));
  } catch {
    return false;
  }
}
