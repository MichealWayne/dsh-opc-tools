import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Context } from '@deepseek-ai/cordis';
import { apply, inject } from '../src/client/index';
import { Workbench } from '../ui/Workbench';

describe('client workbench contract', () => {
  it('waits for slots and registers matching sidebar and main IDs with disposers', () => {
    const registrations: Array<{ name: string; id?: string; key?: string }> = [];
    const disposers: Array<() => void> = [];
    const ctx = {
      effect: (callback: () => () => void) => disposers.push(callback()),
      slots: {
        inject: (_name: string, callback: () => () => void) => disposers.push(callback()),
        register: (entry: { name: string; id?: string; key?: string }) => {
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
    disposers.forEach((dispose) => dispose());
    expect(registrations).toHaveLength(0);
  });
  it('renders all eight tools with labeled inputs and only one active tool section', () => {
    const html = renderToStaticMarkup(createElement(Workbench));
    expect(html.match(/<section /g)).toHaveLength(9);
    expect(html.match(/<section hidden=""/g)).toHaveLength(7);
    expect(html).toContain('aria-label="搜索工具"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('for="json-input"');
    expect(html).toContain('aria-label="图片压缩"');
    expect(html).not.toContain('chrome.tabs');
  });
  it('renders result insertion actions only when a conversation handler is supplied', () => {
    const html = renderToStaticMarkup(
      createElement(Workbench, { onInsertText: () => true, embedded: true }),
    );
    expect(html).toContain('插入到对话');
    expect(html).toContain('data-embedded="true"');
    expect(renderToStaticMarkup(createElement(Workbench))).not.toContain('插入到对话');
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
