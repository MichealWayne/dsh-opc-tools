import { TOOLBOX_PACKAGE } from '../market/identity';
import type { Context } from '@deepseek-ai/cordis';
import { useEffect, useState } from 'react';
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client';
import type { SidebarPanelIconOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client';
import type { ConvViewProps, InputState } from '@deepseek-ai/dsh-client-ui-conversation/client';
import type {
  AssistantActionOwnerProps,
  ChatSnapshot,
  UseChat,
} from '@deepseek-ai/dsh-client-ui-chat/client';
import type {} from '@deepseek-ai/dsh-client-ui-chat/client';
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client';
import type {} from '@deepseek-ai/dsh-client-ui-layout/client';
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client';
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client';
import type { ThemeRuntime, ThemeSnapshot } from '@deepseek-ai/dsh-client-ui-theme/client';
import type {} from '@deepseek-ai/dsh-client-ui-slots';
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client';
import type {} from '@deepseek-ai/dsh-token-meter';
import type { ComponentProps } from 'react';
import type { TokenScanOptions, TokenScanResult } from '../logic/token-report';
import type { ContextTimeline } from '../logic/context-timeline';
import { createMarketPanel, shouldRestoreMarket } from './market';
import { ToolboxPanel } from './panel';
import { Workbench } from '../../ui/Workbench';
import { TokenScanProvider, type TokenScan } from '../../ui/token-scan-context';

declare module '@deepseek-ai/cordis' {
  interface Context {
    connection: ConnectionHandle;
    theme: ThemeRuntime;
  }
  interface Events {
    'theme/change'(snapshot: ThemeSnapshot): void;
  }
}
import { clearChatHandoff, clearChatHandoffs, stageChatText, useChatHandoff } from './handoff';

const panelId = 'toolbox' as MainPanelId;

export const name = TOOLBOX_PACKAGE;
export const inject = ['slots', 'connection', 'theme'];

function useClientColorScheme(ctx: Context): 'light' | 'dark' {
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>(
    () => ctx.theme.getTheme().active.colorScheme,
  );

  useEffect(() => {
    const dispose = ctx.on('theme/change', (snapshot) => {
      setColorScheme(snapshot.active.colorScheme);
    });
    // Read again after subscribing so a change between render and effect setup is not missed.
    setColorScheme(ctx.theme.getTheme().active.colorScheme);
    return () => {
      dispose();
    };
  }, [ctx]);

  return colorScheme;
}

function ToolboxConversationView({
  inputActions,
  sessionId,
  useInput,
  useProjection,
  theme,
}: ConvViewProps & { theme: 'light' | 'dark' }) {
  const handoff = useChatHandoff(sessionId);
  const input = useInput((snapshot: InputState) => snapshot);
  const contextTimeline = useProjection('toolboxContextTimeline');
  const contextBreakdown = useProjection('contextBreakdown');
  const contextPressure = useProjection('contextPressure');
  const aiRequestDisabledReason = getAiRequestDisabledReason(input);
  return (
    <Workbench
      key={sessionId}
      embedded
      theme={theme}
      contextTimeline={contextTimeline}
      contextBreakdown={contextBreakdown}
      contextPressure={contextPressure}
      chatHandoff={handoff}
      onClearHandoff={() => clearChatHandoff(sessionId)}
      aiRequestDisabled={Boolean(aiRequestDisabledReason)}
      aiRequestDisabledReason={aiRequestDisabledReason}
      onAskAI={(text) => {
        if (aiRequestDisabledReason) return false;
        if (!inputActions.insertText(text, inputActions.captureInsertion())) return false;
        inputActions.submit();
        return true;
      }}
      onInsertText={(text) => inputActions.insertText(text, inputActions.captureInsertion())}
    />
  );
}

function getAiRequestDisabledReason(input: InputState): string | undefined {
  if (input.phase !== 'plain') return '当前对话正在处理消息，请稍后再试。';
  if (input.attachmentIds.length > 0) return '请先处理聊天输入框中的附件，再发送 AI 请求。';
  if (input.draft || input.occurrences.length > 0)
    return '聊天输入框已有草稿；请先发送或清空，避免覆盖草稿。';
  return undefined;
}

type AssistantActionProps = AssistantActionOwnerProps &
  Pick<ConvViewProps, 'sessionId'> & { useChat: UseChat };

function SendToToolboxAction({ messageId, sessionId, useChat }: AssistantActionProps) {
  const [status, setStatus] = useState('');
  const text = useChat((snapshot: ChatSnapshot) => {
    const message = snapshot.legacy.nodes.find(
      (node) => node.kind === 'assistant' && node.messageId === messageId,
    );
    if (!message || message.kind !== 'assistant') return '';
    return message.blocks
      .filter((block) => block.kind === 'text')
      .map((block) => block.text)
      .join('\n\n')
      .trim();
  });

  if (!text) return null;
  return (
    <button
      type="button"
      title="送入工具箱"
      aria-label="送入工具箱"
      onClick={() => {
        setStatus(
          stageChatText(sessionId, text)
            ? '已暂存，请切换到工具箱视图'
            : '消息超过 1,000,000 字符，请复制所需片段',
        );
      }}
      style={{
        alignItems: 'center',
        background: 'transparent',
        border: 0,
        borderRadius: 6,
        color: 'inherit',
        cursor: 'pointer',
        display: 'inline-flex',
        font: 'inherit',
        gap: 5,
        opacity: 0.78,
        padding: '4px 6px',
      }}
    >
      <svg
        aria-hidden="true"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 7.5h16v12H4z" />
        <path d="M8 7.5V5h8v2.5M4 12h16M10 12v2h4v-2" />
      </svg>
      {status || '送入工具箱'}
    </button>
  );
}

function ToolboxIcon({ size, active }: SidebarPanelIconOwnerProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-active={active}
    >
      <path d="M4 7.5h16v12H4z" />
      <path d="M8 7.5V5h8v2.5M4 12h16M10 12v2h4v-2" />
    </svg>
  );
}

export function apply(ctx: Context): void {
  ctx.effect(() => () => clearChatHandoffs());

  const scanTokenLogs: TokenScan = async (options: TokenScanOptions) => {
    const result = await ctx.connection.rpc.call('/api', 'toolbox/token-scan', options);
    if (!result.ok) throw new Error(result.error.message);
    return result.value as TokenScanResult;
  };
  const MarketPanel = createMarketPanel(ctx);
  const ConnectedToolboxPanel = (props: ComponentProps<typeof ToolboxPanel>) => {
    const theme = useClientColorScheme(ctx);
    return (
      <TokenScanProvider scan={scanTokenLogs}>
        <ToolboxPanel
          {...props}
          theme={theme}
          MarketPanel={MarketPanel}
          restoreMarket={shouldRestoreMarket()}
        />
      </TokenScanProvider>
    );
  };
  const ConnectedConversationView = (props: ConvViewProps) => {
    const theme = useClientColorScheme(ctx);
    return (
      <TokenScanProvider scan={scanTokenLogs}>
        <ToolboxConversationView {...props} theme={theme} />
      </TokenScanProvider>
    );
  };

  ctx.slots.inject('main', () =>
    ctx.slots.register(
      {
        name: 'main',
        key: panelId,
      },
      ConnectedToolboxPanel,
    ),
  );

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: panelId,
        order: 20,
        label: () => '工具箱',
      },
      ToolboxIcon,
    ),
  );

  ctx.slots.inject('conversation.view', () =>
    ctx.slots.register(
      {
        name: 'conversation.view',
        id: panelId,
        order: 80,
        label: () => '工具箱视图',
      },
      ConnectedConversationView,
    ),
  );

  ctx.slots.inject('conversation.chat.assistant-actions', () =>
    ctx.slots.register(
      {
        name: 'conversation.chat.assistant-actions',
        id: 'toolbox-send-to-toolbox',
        order: 30,
      },
      SendToToolboxAction,
    ),
  );
}
