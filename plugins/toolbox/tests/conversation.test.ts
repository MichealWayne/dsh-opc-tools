import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { Context } from '@deepseek-ai/cordis';
import type { ConvViewProps, InputState } from '@deepseek-ai/dsh-client-ui-conversation/client';

const { workbench } = vi.hoisted(() => ({ workbench: vi.fn((_props: unknown) => null) }));
vi.mock('../ui/Workbench', () => ({ Workbench: workbench }));
import { apply } from '../src/client';

function view(input: Partial<InputState>, accepted = true) {
  let component: ComponentType<ConvViewProps>;
  apply({
    effect: () => {},
    theme: { getTheme: () => ({ active: { colorScheme: 'light' } }) },
    slots: {
      inject: (_name: string, callback: () => void) => callback(),
      register: (entry: { name: string }, render: ComponentType<ConvViewProps>) => {
        if (entry.name === 'conversation.view') component = render;
        return () => {};
      },
    },
  } as unknown as Context);
  const span = {};
  const actions = {
    captureInsertion: vi.fn(() => span),
    insertText: vi.fn(() => accepted),
    submit: vi.fn(),
    setDraft: vi.fn(),
  };
  const snapshot = { phase: 'plain', draft: '', attachmentIds: [], occurrences: [], ...input };
  renderToStaticMarkup(
    createElement(component!, {
      sessionId: 'test-session',
      inputActions: actions,
      useProjection: () => undefined,
      useInput: (selector: (state: unknown) => unknown) => selector(snapshot),
    } as unknown as ConvViewProps),
  );
  const props = workbench.mock.calls.at(-1)![0] as unknown as {
    aiRequestDisabled: boolean;
    onAskAI: (text: string) => boolean;
  };
  return { props, actions, span };
}

it('protects whitespace drafts, attachments, references and busy input from AI submission', () => {
  for (const input of [
    { draft: ' ' },
    { attachmentIds: ['attachment'] },
    { occurrences: [{}] },
    { phase: 'submitting' },
  ]) {
    const { props, actions } = view(input as Partial<InputState>);
    expect(props.aiRequestDisabled).toBe(true);
    expect(props.onAskAI('request')).toBe(false);
    expect(actions.insertText).not.toHaveBeenCalled();
    expect(actions.submit).not.toHaveBeenCalled();
  }
});

it('submits only after revision-guarded insertion succeeds without replacing the document', () => {
  const { props, actions, span } = view({});
  expect(props.onAskAI('request')).toBe(true);
  expect(actions.insertText).toHaveBeenCalledWith('request', span);
  expect(actions.setDraft).not.toHaveBeenCalled();
  expect(actions.submit).toHaveBeenCalledOnce();
  const rejected = view({}, false);
  expect(rejected.props.onAskAI('request')).toBe(false);
  expect(rejected.actions.submit).not.toHaveBeenCalled();
});
