import { describe, expect, it } from 'vitest';
import { jsonImportCandidates } from '../src/logic/chat-import';
import {
  clearChatHandoff,
  clearChatHandoffs,
  getChatHandoff,
  stageChatText,
} from '../src/client/handoff';
import { apply } from '../src/client';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Context } from '@deepseek-ai/cordis';
import { Workbench } from '../ui/Workbench';

describe('assistant message import', () => {
  it('offers JSON blocks before the complete message without guessing from prose', () => {
    const text = '说明\n```json\n{"x":1}\n```\n还有\n~~~\n[1,2]\n~~~~\n';
    expect(jsonImportCandidates(text).map((entry) => entry.text)).toEqual([
      '{"x":1}',
      '[1,2]',
      text,
    ]);
    expect(jsonImportCandidates('JSON 在这里：{"x":1}')).toHaveLength(1);
  });
  it('leaves invalid, unclosed and other-language fences available only as the full message', () => {
    for (const text of [
      '```json\n{bad}\n```',
      '```json\n{}',
      '```javascript\n{}\n```',
      '````text\n```json\n{}\n```\n````',
    ])
      expect(jsonImportCandidates(text)).toEqual([{ label: '完整助手消息', text }]);
  });
  it('does not load any handoff into the editor until the user chooses import', () => {
    const html = renderToStaticMarkup(
      createElement(Workbench, {
        embedded: true,
        chatHandoff: { id: 1, text: 'UNIQUE_ASSISTANT_TEXT' },
      }),
    );
    expect(html).toMatch(/id="json-input"[^>]*>\{&quot;project&quot;/);
  });
});

describe('handoff lifetime', () => {
  it('rejects oversized text and releases session text on unload', () => {
    clearChatHandoffs();
    expect(stageChatText('s', 'message')).toBe(true);
    expect(stageChatText('s', 'x'.repeat(1_000_001))).toBe(false);
    expect(getChatHandoff('s')?.text).toBe('message');
    for (let index = 0; index < 32; index++) stageChatText(`s-${index}`, 'recent');
    expect(getChatHandoff('s')).toBeUndefined();
    clearChatHandoff('s-0');
    expect(getChatHandoff('s-0')).toBeUndefined();
    expect(getChatHandoff('s-31')?.text).toBe('recent');
    const disposers: Array<() => void> = [];
    apply({
      effect: (callback: () => () => void) => disposers.push(callback()),
      slots: { inject: () => {} },
    } as unknown as Context);
    disposers.forEach((dispose) => dispose());
    expect(getChatHandoff('s-31')).toBeUndefined();
  });
});
