import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Context } from '@deepseek-ai/cordis';
import { apply, inject } from '../src/client/index';
import { Workbench } from '../ui/Workbench';
import { TokenExplore } from '../ui/TokenExplore';
import type { TokenEvidence } from '../src/logic/token-report';

describe('client workbench contract', () => {
  it('keeps the selected date and source aligned with the session ranking', () => {
    const evidence: TokenEvidence = {
      sources: {
        Codex: {
          status: 'available',
          total_tokens: 400,
          daily: { '2026-12-01': 100, '2026-12-02': 300 },
          breakdown: {
            period: {
              models: [],
              projects: [],
              sessions: [
                { number: 1, project: 'alpha', tokens: 250 },
                { number: 2, project: 'beta', tokens: 150 },
              ],
            },
            days: {
              '2026-12-01': {
                models: [],
                projects: [],
                sessions: [{ number: 1, project: 'alpha', tokens: 100 }],
              },
              '2026-12-02': {
                models: [],
                projects: [],
                sessions: [
                  { number: 1, project: 'alpha', tokens: 150 },
                  { number: 2, project: 'beta', tokens: 150 },
                ],
              },
            },
          },
        },
        Pi: {
          status: 'available',
          total_tokens: 60,
          daily: { '2026-12-01': 60 },
          breakdown: {
            period: {
              models: [],
              projects: [],
              sessions: [{ number: 1, project: 'gamma', tokens: 60 }],
            },
            days: {
              '2026-12-01': {
                models: [],
                projects: [],
                sessions: [{ number: 1, project: 'gamma', tokens: 60 }],
              },
            },
          },
        },
      },
    };
    const html = renderToStaticMarkup(
      createElement(TokenExplore, {
        evidence,
        dates: ['2026-12-01', '2026-12-02'],
        day: '2026-12-02',
        onDayChange: () => {},
        source: 'Codex',
        onSourceChange: () => {},
        mode: 'top-sessions',
      }),
    );
    expect(html).toContain('2026-12-02 · 300 tokens');
    expect(html).toContain('alpha');
    expect(html).toContain('beta');
    expect(html).not.toContain('gamma');
    expect(html).not.toContain('2026-12-01');
  });
  it('waits for slots and registers matching sidebar and main IDs with disposers', () => {
    const registrations: Array<{
      name: string;
      id?: string;
      key?: string;
      label?: () => string;
    }> = [];
    const disposers: Array<() => void> = [];
    const ctx = {
      effect: (callback: () => () => void) => disposers.push(callback()),
      slots: {
        inject: (_name: string, callback: () => () => void) => disposers.push(callback()),
        register: (entry: { name: string; id?: string; key?: string; label?: () => string }) => {
          registrations.push(entry);
          return () => registrations.splice(registrations.indexOf(entry), 1);
        },
      },
    };
    expect(inject).toContain('slots');
    apply(ctx as unknown as Context);
    expect(registrations.map((entry) => [entry.name, entry.id ?? entry.key])).toEqual([
      ['main', 'toolbox'],
      ['sidebar.panellist', 'toolbox'],
      ['conversation.view', 'toolbox'],
      ['conversation.chat.assistant-actions', 'toolbox-send-to-toolbox'],
    ]);
    expect(registrations.find((entry) => entry.name === 'conversation.view')?.label?.()).toBe(
      '工具箱视图',
    );
    disposers.forEach((dispose) => dispose());
    expect(registrations).toHaveLength(0);
  });
  it('renders all eight tools with labeled inputs and only one active tool section', () => {
    const html = renderToStaticMarkup(createElement(Workbench));
    expect(html.match(/<section (?:hidden="" )?aria-label=/g)).toHaveLength(8);
    expect(html.match(/<section hidden=""/g)).toHaveLength(7);
    expect(html).toContain('aria-label="搜索工具"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('for="json-input"');
    expect(html).toContain('aria-label="图片压缩"');
    expect(html).not.toContain('当前会话诊断');
    expect(html).not.toContain('chrome.tabs');
  });
  it('exposes the market in the main workbench and mounts it only when selected', () => {
    const MarketPanel = () => createElement('div', { 'data-market-fixture': true });
    const initial = renderToStaticMarkup(createElement(Workbench, { MarketPanel }));
    expect(initial).toContain('插件市场');
    expect(initial).not.toContain('data-market-fixture');
    const restored = renderToStaticMarkup(
      createElement(Workbench, { MarketPanel, restoreMarket: true }),
    );
    expect(restored).toContain('data-market-fixture');
    expect(restored).toContain('aria-labelledby="tb-market-title"');
    expect(renderToStaticMarkup(createElement(Workbench, { embedded: true }))).not.toContain(
      '插件市场',
    );
  });
  it('renders result insertion actions only when a conversation handler is supplied', () => {
    const html = renderToStaticMarkup(
      createElement(Workbench, { onInsertText: () => true, embedded: true }),
    );
    expect(html).toContain('插入到对话');
    expect(html).toContain('data-embedded="true"');
    expect(renderToStaticMarkup(createElement(Workbench))).not.toContain('插入到对话');
  });
  it('renders current-session composition, provider usage trend and context events', () => {
    const html = renderToStaticMarkup(
      createElement(Workbench, {
        contextTimeline: {
          requests: [
            {
              seq: 4,
              time: 1_700_000_000_000,
              turn: 1,
              step: 1,
              promptTokens: 120,
              inputTokens: 100,
              outputTokens: 20,
              cacheReadTokens: 15,
              cacheWriteTokens: 5,
            },
          ],
          events: [{ seq: 6, time: 1_700_000_001_000, kind: 'compaction', tokensRemoved: 500 }],
        },
        contextBreakdown: { systemTokens: 10, toolsTokens: 20, messageTokens: 90 },
        contextPressure: { pressureTokens: 120, projectedTokens: 150, contextWindow: 1000 },
      }),
    );
    expect(html).toContain('当前会话诊断');
    expect(html).toContain('aria-label="预计上下文占用"');
    expect(html).toContain('System');
    expect(html).toContain('最近请求 Prompt');
    expect(html).toContain('预计上下文占用 15.0%');
    expect(html).toContain('约 500 tokens');
  });
  it('offers a real AI request entry only inside the Harness conversation view', () => {
    const html = renderToStaticMarkup(
      createElement(Workbench, {
        embedded: true,
        onAskAI: () => true,
        chatHandoff: { id: 1, text: 'assistant context' },
      }),
    );
    expect(html).toContain('和 AI 一起处理');
    expect(html).toContain('发送给 AI');
    expect(html).toContain('已引用助手回复（17 字符）');
    expect(html).toContain('助手消息暂存区');
    expect(html).toContain('替换 JSON 输入');
    expect(html).toContain('尚未修改工具输入');
    expect(html).not.toContain('已载入助手消息到 JSON 工作台');
    expect(renderToStaticMarkup(createElement(Workbench))).not.toContain('和 AI 一起处理');
  });
});
