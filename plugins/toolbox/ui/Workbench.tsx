import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { TextTool } from './TextTools';
import { ColorTool, SizeTool, TimeTool } from './Converters';
import { ImageTool, QrTool } from './AssetTools';
import { TokenAnalysis } from './TokenAnalysis';
import type {
  ContextBreakdownProjection,
  ContextPressureProjection,
} from '@deepseek-ai/dsh-token-meter';
import type { ContextTimeline } from '../src/logic/context-timeline';
import type {} from '@deepseek-ai/dsh-token-meter';
import type { InsertText } from './shared';
import type { ChatHandoff } from '../src/client/handoff';
import { jsonImportCandidates } from '../src/logic/chat-import';
import styles from './workbench.css?inline';

type ToolIconName =
  | 'tokens'
  | 'json'
  | 'time'
  | 'color'
  | 'size'
  | 'tailwind'
  | 'qr'
  | 'image'
  | 'market';

const tools: Array<{
  id: string;
  name: string;
  short: string;
  group: string;
  icon: ToolIconName;
  description: string;
  tags: string;
  render: (
    onInsertText?: InsertText,
    chatHandoff?: ChatHandoff,
    context?: {
      timeline?: ContextTimeline;
      breakdown?: ContextBreakdownProjection;
      pressure?: ContextPressureProjection;
    },
  ) => ReactNode;
}> = [
  {
    id: 'tokens',
    name: 'Token 分析',
    short: 'Token',
    group: '数据与文本',
    icon: 'tokens',
    description: '分析本机 Agent 历史 usage，并在 DSH 对话中查看当前上下文变化。',
    tags: 'token usage report agent codex claude opencode deepseek harness pi antigravity 统计分析',
    render: (_onInsertText, _chatHandoff, context) => (
      <TokenAnalysis
        contextTimeline={context?.timeline}
        contextBreakdown={context?.breakdown}
        contextPressure={context?.pressure}
      />
    ),
  },
  {
    id: 'json',
    name: 'JSON 工作台',
    short: 'JSON',
    group: '数据与文本',
    icon: 'json',
    description: '把复杂的数据，整理得清清楚楚。',
    tags: 'json 格式化 校验 压缩',
    render: (onInsertText, chatHandoff) => (
      <TextTool
        kind="json"
        onInsertText={onInsertText}
        initialInput={chatHandoff?.text}
        initialInputId={chatHandoff?.id}
      />
    ),
  },
  {
    id: 'time',
    name: '时间转换',
    short: '时间',
    group: '数据与文本',
    icon: 'time',
    description: '在时间戳、ISO 与不同时区之间轻松转换。',
    tags: 'date timestamp 日期 秒 毫秒 时区',
    render: (onInsertText) => <TimeTool onInsertText={onInsertText} />,
  },
  {
    id: 'color',
    name: '颜色转换',
    short: '颜色',
    group: '设计与样式',
    icon: 'color',
    description: '预览颜色，一键取得需要的颜色表达。',
    tags: 'hex rgb hsl hsv hsb color 对比度',
    render: (onInsertText) => <ColorTool onInsertText={onInsertText} />,
  },
  {
    id: 'size',
    name: '尺寸换算',
    short: '尺寸',
    group: '设计与样式',
    icon: 'size',
    description: '从像素到相对单位，让布局更从容。',
    tags: 'px rem vw unit 单位',
    render: (onInsertText) => <SizeTool onInsertText={onInsertText} />,
  },
  {
    id: 'tailwind',
    name: 'Tailwind → CSS',
    short: 'CSS',
    group: '设计与样式',
    icon: 'tailwind',
    description: '把常用工具类还原成清晰、可复制的 CSS。',
    tags: 'tailwind css 样式 转换',
    render: (onInsertText) => <TextTool kind="tailwind" onInsertText={onInsertText} />,
  },
  {
    id: 'qr',
    name: '二维码',
    short: '二维码',
    group: '图片与分享',
    icon: 'qr',
    description: '一个链接，一段文字，扫码即可带走。',
    tags: 'qrcode qr 二维码 png',
    render: () => <QrTool />,
  },
  {
    id: 'image',
    name: '图片压缩',
    short: '图片',
    group: '图片与分享',
    icon: 'image',
    description: '调整体积与尺寸，为下一次分享做好准备。',
    tags: 'image jpg png webp 图片 压缩 转换',
    render: () => <ImageTool />,
  },
] as const;

function ToolIcon({ name }: { name: ToolIconName }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 18 18',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (name) {
    case 'tokens':
      return (
        <svg {...common}>
          <path d="M3 15h12M4.5 12V9m3.25 3V5m3.25 7V7m3.25 5V3" />
        </svg>
      );
    case 'json':
      return (
        <svg {...common} stroke="none">
          <text
            x="9"
            y="12.5"
            fill="currentColor"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontSize="10"
            fontWeight="600"
            textAnchor="middle"
          >
            {'{}'}
          </text>
        </svg>
      );
    case 'time':
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="6.25" />
          <path d="M9 5.5V9l2.5 1.5" />
        </svg>
      );
    case 'color':
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="6.25" />
          <path d="M9 2.75v12.5M9 9h6.25" />
          <circle cx="5.5" cy="6" r=".7" fill="currentColor" stroke="none" />
          <circle cx="5.5" cy="12" r=".7" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'size':
      return (
        <svg {...common}>
          <path d="M3 6h12m0 0-2.5-2.5M15 6l-2.5 2.5M15 12H3m0 0 2.5-2.5M3 12l2.5 2.5" />
        </svg>
      );
    case 'tailwind':
      return (
        <svg {...common}>
          <path d="M3 6.5h12M9 6.5v8M6.5 14.5h5" />
        </svg>
      );
    case 'qr':
      return (
        <svg {...common}>
          <path d="M3 7V3h4m4 0h4v4m0 4v4h-4m-4 0H3v-4" />
          <path d="M5 5h1v1H5zm7 0h1v1h-1zm-7 7h1v1H5zm4-4h1v1H9zm3 3h1v1h-1z" />
        </svg>
      );
    case 'market':
      return (
        <svg {...common}>
          <rect x="3" y="6" width="12" height="9" rx="2" />
          <path d="M6.5 6V5a2.5 2.5 0 0 1 5 0v1M7 10h4" />
        </svg>
      );
    case 'image':
      return (
        <svg {...common}>
          <rect x="2.75" y="3.25" width="12.5" height="11.5" rx="2" />
          <circle cx="6.5" cy="7" r="1.1" />
          <path d="m4 12 3.2-3 2.3 2 1.5-1.3L14 12" />
        </svg>
      );
  }
}

function AiCollaboration({
  context,
  disabled,
  disabledReason,
  onAskAI,
}: {
  context?: string;
  disabled: boolean;
  disabledReason?: string;
  onAskAI?: (text: string) => boolean;
}) {
  const [request, setRequest] = useState('');
  const [status, setStatus] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  useEffect(() => {
    setIncludeContext(true);
    setStatus('');
  }, [context]);
  const oversized = includeContext && (context?.length ?? 0) > 50_000;

  function send() {
    const instruction = request.trim();
    if (!instruction || !onAskAI || disabled || oversized) return;
    const text =
      context && includeContext
        ? `请根据以下上下文完成我的请求。\n\n【我的请求】\n${instruction}\n\n【上下文】\n${context}`
        : instruction;
    setStatus(
      onAskAI(text)
        ? '已提交发送请求，请切回“聊天”视图检查发送状态和 AI 回复。'
        : '当前对话状态已变化，请检查聊天输入框后重试。',
    );
  }

  return (
    <section className="tb-card tb-ai-card" aria-label="AI 协作">
      <div className="tb-ai-heading">
        <div>
          <h2>和 AI 一起处理</h2>
          <p className="tb-hint">
            {context
              ? `已引用助手回复（${context.length.toLocaleString()} 字符）`
              : '写下你的问题，直接发送到当前 Harness 对话。'}
          </p>
        </div>
        <span className="tb-ai-badge">当前模型</span>
      </div>
      {context && (
        <label className="tb-context-toggle">
          <input
            type="checkbox"
            checked={includeContext}
            onChange={(event) => setIncludeContext(event.target.checked)}
          />
          随请求附上暂存的助手消息
        </label>
      )}
      <textarea
        className="tb-ai-request"
        aria-label="给 AI 的请求"
        placeholder="例如：解释这段内容、检查逻辑问题，或改写得更简洁…"
        rows={3}
        maxLength={10_000}
        value={request}
        onChange={(event) => {
          setRequest(event.target.value);
          setStatus('');
        }}
      />
      <div className="tb-ai-footer">
        <span className="tb-hint">请求和勾选的上下文会发送给当前模型；本地转换无需模型。</span>
        <button
          className="tb-primary"
          disabled={!request.trim() || disabled || oversized || !onAskAI}
          onClick={send}
        >
          发送给 AI <span aria-hidden="true">↗</span>
        </button>
      </div>
      {disabledReason && <p className="tb-hint">{disabledReason}</p>}
      {oversized && (
        <p className="tb-error" role="alert">
          上下文超过 50,000 字符，请取消附带上下文后发送，或在聊天中选取所需片段。
        </p>
      )}
      <p className="tb-feedback" role="status">
        {status}
      </p>
    </section>
  );
}

function HandoffPreview({
  handoff,
  onImport,
  onClear,
}: {
  handoff: ChatHandoff;
  onImport: (text: string) => void;
  onClear?: () => void;
}) {
  const [candidates] = useState(() => jsonImportCandidates(handoff.text));
  const [selected, setSelected] = useState(0);
  const [imported, setImported] = useState(false);
  const candidate = candidates[selected]!;
  return (
    <section className="tb-card tb-handoff-card" aria-label="助手消息暂存区">
      <div className="tb-ai-heading">
        <h2>来自当前对话</h2>
        {onClear && <button onClick={onClear}>移除暂存</button>}
      </div>
      <p className="tb-hint">
        先预览再载入，当前工具输入会在载入后替换；可撤销载入。移除暂存不删除聊天消息。
      </p>
      <label className="tb-field">
        <span>载入内容</span>
        <select
          value={selected}
          onChange={(event) => {
            setSelected(Number(event.target.value));
            setImported(false);
          }}
        >
          {candidates.map((entry, index) => (
            <option key={index} value={index}>
              {entry.label} · {entry.text.length.toLocaleString()} 字符
            </option>
          ))}
        </select>
      </label>
      <textarea
        className="tb-textarea tb-handoff-preview"
        aria-label="待载入内容预览"
        readOnly
        value={candidate.text}
        spellCheck={false}
      />
      <div className="tb-ai-footer">
        <span className="tb-hint" role="status">
          {imported ? '已载入 JSON 工作台，可在下方处理或撤销。' : '仅暂存，尚未修改工具输入。'}
        </span>
        <button
          onClick={() => {
            onImport(candidate.text);
            setImported(true);
          }}
        >
          替换 JSON 输入
        </button>
      </div>
    </section>
  );
}

export function Workbench({
  onInsertText,
  chatHandoff,
  onClearHandoff,
  onAskAI,
  aiRequestDisabled = false,
  aiRequestDisabledReason,
  embedded = false,
  theme: clientTheme,
  contextTimeline,
  contextBreakdown,
  contextPressure,
  MarketPanel,
  restoreMarket = false,
}: {
  onInsertText?: InsertText;
  chatHandoff?: ChatHandoff;
  onClearHandoff?: () => void;
  onAskAI?: (text: string) => boolean;
  aiRequestDisabled?: boolean;
  aiRequestDisabledReason?: string;
  embedded?: boolean;
  theme?: 'light' | 'dark';
  contextTimeline?: ContextTimeline;
  contextBreakdown?: ContextBreakdownProjection;
  contextPressure?: ContextPressureProjection;
  MarketPanel?: ComponentType;
  restoreMarket?: boolean;
}) {
  const [active, setActive] = useState(() => (MarketPanel && restoreMarket ? 'market' : 'tokens'));
  const [query, setQuery] = useState('');
  const [imported, setImported] = useState<ChatHandoff>();
  const [localTheme, setLocalTheme] = useState<'light' | 'dark'>(() =>
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light',
  );
  const theme = clientTheme ?? localTheme;
  const market = MarketPanel
    ? {
        id: 'market',
        name: '插件市场',
        short: '插件市场',
        group: '扩展',
        icon: 'market' as const,
        tags: 'market 安装 更新 社区',
      }
    : undefined;
  const pages = market ? [...tools, market] : tools;
  const marketActive = Boolean(MarketPanel && active === 'market');
  const current = pages.find((tool) => tool.id === active) ?? tools[0]!;
  const filtered = pages.filter((tool) =>
    `${tool.name} ${tool.tags}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="dsh-toolbox" data-theme={theme} data-embedded={embedded || undefined}>
      <style>{styles}</style>
      <div className="tb-shell">
        <aside className="tb-sidebar">
          <div className="tb-brand">
            <span className="tb-brand-mark">⌘</span>
            <div>
              <strong>开发工具箱</strong>
              <span>TOOLBOX / HARNESS</span>
            </div>
          </div>
          <label className="tb-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              aria-label="搜索工具"
              placeholder="搜索工具…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <nav aria-label="工具导航">
            {['扩展', '数据与文本', '设计与样式', '图片与分享'].map((group) => {
              const entries = filtered.filter((tool) => tool.group === group);
              return entries.length ? (
                <div className="tb-nav-group" key={group}>
                  <p>{group}</p>
                  {entries.map((tool) => (
                    <button
                      key={tool.id}
                      aria-current={active === tool.id ? 'page' : undefined}
                      onClick={() => setActive(tool.id)}
                    >
                      <span className="tb-nav-icon" aria-hidden="true">
                        <ToolIcon name={tool.icon} />
                      </span>
                      <span>{tool.name}</span>
                      {active === tool.id && <span className="tb-nav-dot" />}
                    </button>
                  ))}
                </div>
              ) : null;
            })}
            {!filtered.length && <p className="tb-hint">没有找到工具，试试 JSON、颜色或图片。</p>}
          </nav>
          <div className="tb-sidebar-foot">
            <span className="tb-online-dot" /> 工具转换在本地完成
          </div>
        </aside>
        <main className="tb-main">
          <header className="tb-topbar">
            <span>
              工作台 <span className="tb-slash">/</span> {current.short}
            </span>
            {clientTheme === undefined && (
              <button
                onClick={() => setLocalTheme(theme === 'light' ? 'dark' : 'light')}
                aria-label={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              >
                {theme === 'light' ? '☾ 深色' : '☀ 浅色'}
              </button>
            )}
          </header>
          {marketActive && MarketPanel && (
            <section className="tb-market-page" aria-labelledby="tb-market-title">
              <h1 id="tb-market-title">插件市场</h1>
              <div className="tb-market">
                <MarketPanel />
              </div>
            </section>
          )}
          <div className="tb-content" hidden={marketActive}>
            {embedded && chatHandoff && (
              <HandoffPreview
                key={chatHandoff.id}
                handoff={chatHandoff}
                onClear={onClearHandoff}
                onImport={(text) => {
                  setActive('json');
                  setImported((previous) => ({ id: (previous?.id ?? 0) + 1, text }));
                }}
              />
            )}
            {embedded && (
              <AiCollaboration
                context={chatHandoff?.text}
                disabled={aiRequestDisabled}
                disabledReason={aiRequestDisabledReason}
                onAskAI={onAskAI}
              />
            )}
            <div className="tb-page-heading">
              <div>
                <div className="tb-eyebrow">YOUR EVERYDAY DEV KIT</div>
                <h1>{current.name}</h1>
                <p>{'description' in current ? current.description : null}</p>
              </div>
              <span className="tb-local-badge">
                <span className="tb-online-dot" /> LOCAL
              </span>
            </div>
            {tools.map((tool) => (
              <section key={tool.id} hidden={active !== tool.id} aria-label={tool.name}>
                {tool.render(onInsertText, imported, {
                  timeline: contextTimeline,
                  breakdown: contextBreakdown,
                  pressure: contextPressure,
                })}
              </section>
            ))}
            <footer className="tb-footer">
              <span>小工具，专注解决眼前的问题。</span>
              <span>8 项本地工具{embedded ? ' · AI 请求使用当前模型' : ''}</span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
