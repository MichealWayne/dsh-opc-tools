import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatPeriod,
  DEFAULT_EXCLUDED_PROJECT_PREFIXES,
  getDailyTotals,
  getProjectTotals,
  observedTotal,
  sourceIsObserved,
  TOKEN_SOURCES,
  type TokenEvidence,
  type TokenScanOptions,
  type TokenScanResult,
  type TokenSourceName,
} from '../src/logic/token-report';
import { useTokenScan } from './token-scan-context';
import { tokenReportCsv, tokenReportJson } from '../src/logic/token-report-export';
import { downloadBlob } from './shared';
import { TokenExplore } from './TokenExplore';
import type { ContextTimeline } from '../src/logic/context-timeline';
import type {
  ContextBreakdownProjection,
  ContextPressureProjection,
} from '@deepseek-ai/dsh-token-meter';
import type {} from '@deepseek-ai/dsh-token-meter';
import {
  Composition as EComposition,
  DailyTrend,
  Heatmap,
  HourlyTrend,
  SourceShare,
  sourceColors,
} from './TokenCharts';

const number = new Intl.NumberFormat('zh-CN');
const compactNumber = new Intl.NumberFormat('zh-CN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const exclusionStorageKey = 'dsh-toolbox.token-excluded-project-prefixes';

function initialExcludedProjectText(): string {
  try {
    const saved = window.localStorage.getItem(exclusionStorageKey);
    if (saved === null) return DEFAULT_EXCLUDED_PROJECT_PREFIXES.join(', ');
    const savedPrefixes = parseExcludedProjectPrefixes(saved).map((prefix) => prefix.toLowerCase());
    const previousDefaults = ['tennis_', 'fund-'];
    const wasPreviousDefault =
      savedPrefixes.length === previousDefaults.length &&
      previousDefaults.every((prefix) => savedPrefixes.includes(prefix));
    return wasPreviousDefault ? DEFAULT_EXCLUDED_PROJECT_PREFIXES.join(', ') : saved;
  } catch {
    return DEFAULT_EXCLUDED_PROJECT_PREFIXES.join(', ');
  }
}

function parseExcludedProjectPrefixes(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[,;\n]/)
    .map((prefix) => prefix.trim())
    .filter((prefix) => {
      if (!prefix) return false;
      const normalized = prefix.toLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

function filterEvidenceBySource(
  evidence: TokenEvidence | undefined,
  source: TokenSourceName | '',
): TokenEvidence | undefined {
  if (!evidence || !source) return evidence;
  return { ...evidence, sources: { [source]: evidence.sources[source] } };
}

function localDate(timezone: string, date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function shiftDate(dateText: string, days: number): string {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
}

const presets = [
  ['today', '今天'],
  ['week', '本周'],
  ['last-week', '上周'],
  ['last-30', '近 30 天'],
] as const;
type Preset = (typeof presets)[number][0];

function presetRange(preset: Preset, timezone: string) {
  const today = localDate(timezone);
  const tomorrow = shiftDate(today, 1);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const monday = shiftDate(today, -((weekday + 6) % 7));
  switch (preset) {
    case 'today':
      return { start: today, end: tomorrow };
    case 'week':
      return { start: monday, end: tomorrow };
    case 'last-week':
      return { start: shiftDate(monday, -7), end: monday };
    case 'last-30':
      return { start: shiftDate(today, -29), end: tomorrow };
  }
}

const reportViews = [
  ['overview', '概览'],
  ['explore', '明细'],
  ['distribution', '分布'],
  ['coverage', '采集诊断'],
] as const;
type ReportView = (typeof reportViews)[number][0];

const coverageLabels: Record<string, string> = {
  available: '可读取',
  partial: '部分可读取',
  'no-usage-data': '无可识别用量',
  'no-files-found': '未发现日志',
  'no-session-logs-found': '未发现会话日志',
  unreadable: '无法读取',
  'collector-failed': '采集失败',
  'not-selected': '未扫描',
};

function dateRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  if (!Number.isFinite(cursor.getTime()) || !Number.isFinite(endDate.getTime())) return dates;
  if ((endDate.getTime() - cursor.getTime()) / 86_400_000 > 3660) return dates;
  while (cursor < endDate) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function SourceTable({ current, previous }: { current: TokenEvidence; previous?: TokenEvidence }) {
  const total = observedTotal(current) ?? 0;
  const previousTotal = observedTotal(previous) ?? 0;
  return (
    <div className="tb-table-wrap">
      <table className="tb-token-table">
        <thead>
          <tr>
            <th>来源</th>
            <th>当前 tokens</th>
            <th>占比</th>
            <th>上一周期</th>
            <th>变化量</th>
            <th>变化率</th>
            <th>占比变化</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          {TOKEN_SOURCES.map((source) => {
            const now = current.sources[source];
            const before = previous?.sources[source];
            const nowObserved = sourceIsObserved(now);
            const beforeObserved = sourceIsObserved(before);
            const count = nowObserved ? Math.max(0, now?.total_tokens ?? 0) : undefined;
            const priorCount = beforeObserved ? Math.max(0, before?.total_tokens ?? 0) : undefined;
            const delta =
              count !== undefined && priorCount !== undefined ? count - priorCount : undefined;
            const changeRate =
              delta !== undefined && priorCount! > 0 ? (delta / priorCount!) * 100 : undefined;
            const currentShare =
              count !== undefined && total > 0 ? (count / total) * 100 : undefined;
            const previousShare =
              priorCount !== undefined && previousTotal > 0
                ? (priorCount / previousTotal) * 100
                : undefined;
            return (
              <tr key={source}>
                <th scope="row">{source}</th>
                <td>{count === undefined ? '未观测' : number.format(count)}</td>
                <td>{currentShare === undefined ? '—' : `${currentShare.toFixed(1)}%`}</td>
                <td>{priorCount === undefined ? '—' : number.format(priorCount)}</td>
                <td>
                  {delta === undefined ? '—' : `${delta > 0 ? '+' : ''}${number.format(delta)}`}
                </td>
                <td>
                  {changeRate === undefined
                    ? delta === undefined
                      ? '—'
                      : '未定义（上期为 0）'
                    : `${changeRate > 0 ? '+' : ''}${changeRate.toFixed(1)}%`}
                </td>
                <td>
                  {currentShare === undefined || previousShare === undefined
                    ? '—'
                    : `${currentShare - previousShare > 0 ? '+' : ''}${(currentShare - previousShare).toFixed(1)} pp`}
                </td>
                <td>
                  <span className={`tb-token-status ${nowObserved ? 'is-available' : ''}`}>
                    {coverageLabels[now?.status ?? ''] ?? '未包含'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Coverage({ evidence }: { evidence: TokenEvidence }) {
  return (
    <div className="tb-token-coverage">
      {TOKEN_SOURCES.map((source) => {
        const stats = evidence.sources[source];
        return (
          <article key={source}>
            <div>
              <strong>{source}</strong>
              <span className={`tb-token-status ${sourceIsObserved(stats) ? 'is-available' : ''}`}>
                {coverageLabels[stats?.status ?? ''] ?? '未扫描'}
              </span>
            </div>
            <p>
              扫描 {number.format(stats?.files_scanned ?? 0)} 个文件/数据库 ·{' '}
              {number.format(stats?.sessions_with_usage ?? stats?.files_with_usage ?? 0)}{' '}
              个会话/日志有区间内 usage · {number.format(stats?.usage_events ?? 0)} 条 usage 记录 ·
              平均{' '}
              {stats?.usage_events
                ? `${number.format(Math.round((stats.total_tokens ?? 0) / stats.usage_events))} tokens/记录`
                : '—'}
            </p>
            {stats?.errors?.length ? (
              <details>
                <summary>{stats.errors.length} 条异常</summary>
                <pre>
                  {stats.errors
                    .map((error) => error.error ?? error.warning ?? error.path ?? '采集异常')
                    .join('\n')}
                </pre>
              </details>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function CurrentSessionDiagnostics({
  timeline,
  breakdown,
  pressure,
}: {
  timeline?: ContextTimeline;
  breakdown?: ContextBreakdownProjection;
  pressure?: ContextPressureProjection;
}) {
  const requests = timeline?.requests ?? [];
  const events = timeline?.events ?? [];
  const sequences = [
    ...requests.map((request) => request.seq),
    ...events.map((event) => event.seq),
  ];
  const firstSeq = sequences.length ? Math.min(...sequences) : 0;
  const lastSeq = sequences.length ? Math.max(...sequences) : firstSeq;
  const seqSpan = Math.max(1, lastSeq - firstSeq);
  const maxTokens = Math.max(1, ...requests.map((request) => request.promptTokens));
  const chartX = (seq: number) => 24 + ((seq - firstSeq) / seqSpan) * 552;
  const chartPoints = requests
    .map((request) => {
      const x = requests.length < 2 ? 300 : chartX(request.seq);
      const y = 132 - (request.promptTokens / maxTokens) * 112;
      return `${x},${y}`;
    })
    .join(' ');
  const occupancy =
    pressure?.projectedTokens !== undefined && pressure.contextWindow
      ? (pressure.projectedTokens / pressure.contextWindow) * 100
      : undefined;
  const recentPromptTokens = requests.at(-1)?.promptTokens ?? pressure?.pressureTokens;

  return (
    <section className="tb-card tb-context-diagnostics">
      <div className="tb-context-heading">
        <div>
          <h2>当前会话诊断</h2>
          <p>来自 DSH 会话投影；仅展示 token 数，不读取或传输消息正文。</p>
        </div>
        {occupancy !== undefined && (
          <span className="tb-context-occupancy">预计上下文占用 {occupancy.toFixed(1)}%</span>
        )}
      </div>

      <div className="tb-context-stats">
        <article>
          <span>System</span>
          <strong>{breakdown ? compactNumber.format(breakdown.systemTokens) : '—'}</strong>
        </article>
        <article>
          <span>工具定义</span>
          <strong>{breakdown ? compactNumber.format(breakdown.toolsTokens) : '—'}</strong>
        </article>
        <article>
          <span>消息与其他</span>
          <strong>{breakdown ? compactNumber.format(breakdown.messageTokens) : '—'}</strong>
        </article>
        <article>
          <span>最近请求 Prompt</span>
          <strong>
            {recentPromptTokens === undefined ? '—' : compactNumber.format(recentPromptTokens)}
          </strong>
        </article>
      </div>

      <p className="tb-context-estimate-note">
        System、工具定义和消息构成是 DSH 的启发式估算；请求趋势使用模型提供方上报的 usage。
        {pressure?.projectedTokens !== undefined && pressure.contextWindow
          ? ` 下一请求估算 ${number.format(pressure.projectedTokens)} / ${number.format(pressure.contextWindow)} tokens。`
          : ''}
      </p>

      <div className="tb-context-chart-wrap">
        {requests.length ? (
          <svg
            className="tb-context-chart"
            viewBox="0 0 600 150"
            role="img"
            aria-label="最近请求的 prompt token 趋势"
          >
            {[20, 76, 132].map((y) => (
              <line key={y} x1="24" x2="576" y1={y} y2={y} className="tb-context-gridline" />
            ))}
            {events.map((event) => {
              const x = 24 + ((event.seq - firstSeq) / seqSpan) * 552;
              return (
                <line
                  key={`${event.seq}-${event.kind}`}
                  x1={x}
                  x2={x}
                  y1="12"
                  y2="136"
                  className={`tb-context-marker is-${event.kind}`}
                />
              );
            })}
            {requests.length > 1 && <polyline points={chartPoints} className="tb-context-line" />}
            {requests.map((request) => {
              const x = requests.length < 2 ? 300 : chartX(request.seq);
              const y = 132 - (request.promptTokens / maxTokens) * 112;
              return (
                <circle key={request.seq} cx={x} cy={y} r="3.5" className="tb-context-point" />
              );
            })}
          </svg>
        ) : (
          <p className="tb-hint">当前会话还没有可用的 provider usage 记录。</p>
        )}
        <div className="tb-context-legend">
          <span>
            <i className="is-request" /> Prompt tokens
          </span>
          <span>
            <i className="is-compaction" /> 压缩
          </span>
          <span>
            <i className="is-prune" /> 裁剪
          </span>
          <span>
            <i className="is-injection" /> 注入/模式
          </span>
          <span>
            最近 {requests.length} / 120 次请求 · {events.length} / 60 个事件
          </span>
        </div>
      </div>

      {events.length > 0 && (
        <div className="tb-context-events" aria-label="最近上下文整理事件">
          {events
            .slice(-6)
            .reverse()
            .map((event) => (
              <span key={`${event.seq}-${event.kind}`}>
                {event.kind === 'compaction'
                  ? `压缩 · ${event.tokensRemoved === undefined ? '移除 token 数未知' : `约 ${number.format(event.tokensRemoved)} tokens`}`
                  : event.kind === 'prune'
                    ? `裁剪 · ${event.tokensRemoved === undefined ? '移除 token 数未知' : `约 ${number.format(event.tokensRemoved)} tokens`}`
                    : event.kind === 'mode'
                      ? `Plan 模式 · ${event.active ? '开启' : '关闭'}`
                      : `上下文注入 · ${[event.form, event.name ?? event.sourceKind].filter(Boolean).join(' / ') || '来源已记录'}`}
              </span>
            ))}
        </div>
      )}
    </section>
  );
}

function ScanProgress() {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(
      () => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);
  return (
    <section className="tb-card tb-token-scan-loading" role="status" aria-live="polite">
      <span className="tb-token-scan-spinner" aria-hidden="true" />
      <div className="tb-token-scan-loading-copy">
        <strong>正在扫描并分析本机日志</strong>
        <span>扫描在 DSH Host 上执行，文件较多时可能需要一些时间。</span>
        <span>
          已用时 {Math.floor(elapsedSeconds / 60)} 分 {elapsedSeconds % 60} 秒
        </span>
        <div className="tb-token-indeterminate">
          <i />
        </div>
      </div>
    </section>
  );
}

export function TokenAnalysis({
  contextTimeline,
  contextBreakdown,
  contextPressure,
}: {
  contextTimeline?: ContextTimeline;
  contextBreakdown?: ContextBreakdownProjection;
  contextPressure?: ContextPressureProjection;
} = {}) {
  const initial = useMemo(() => presetRange('last-week', 'Asia/Shanghai'), []);
  const scan = useTokenScan();
  const [report, setReport] = useState<{ result: TokenScanResult; options: TokenScanOptions }>();
  const current = report?.result.current;
  const previous = report?.result.previous;
  const applied = report?.options;
  const [preset, setPreset] = useState<Preset | undefined>('last-week');
  const [view, setView] = useState<ReportView>('overview');
  const [selectedDay, setSelectedDay] = useState('');
  const [selectedSource, setSelectedSource] = useState<TokenSourceName | ''>('');
  const reportNav = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [timezone, setTimezone] = useState('Asia/Shanghai');
  const [excludedProjectText, setExcludedProjectText] = useState(initialExcludedProjectText);
  const excludedProjectPrefixes = useMemo(
    () => parseExcludedProjectPrefixes(excludedProjectText),
    [excludedProjectText],
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const scoped = useMemo(
    () => filterEvidenceBySource(current, selectedSource),
    [current, selectedSource],
  );
  const previousScoped = useMemo(
    () => filterEvidenceBySource(previous, selectedSource),
    [previous, selectedSource],
  );
  const daily = useMemo(() => (scoped ? getDailyTotals(scoped) : {}), [scoped]);
  const dates = useMemo(() => (applied ? dateRange(applied.start, applied.end) : []), [applied]);
  const draftChanged =
    applied &&
    (start !== applied.start ||
      end !== applied.end ||
      timezone !== applied.timezone ||
      excludedProjectPrefixes.join('\n') !== applied.excludedProjectPrefixes?.join('\n'));
  const projects = useMemo(
    () => (view === 'distribution' && scoped ? getProjectTotals(scoped) : []),
    [scoped, view],
  );
  const periodTotal = observedTotal(scoped);
  const currentTotal = selectedDay ? (daily[selectedDay] ?? 0) : periodTotal;
  const previousTotal = observedTotal(previousScoped);
  const comparableTotals = useMemo(() => {
    if (!scoped || !previousScoped || selectedDay) return undefined;
    let currentValue = 0;
    let previousValue = 0;
    let sources = 0;
    for (const source of TOKEN_SOURCES) {
      const currentStats = scoped.sources[source];
      const previousStats = previousScoped.sources[source];
      if (!sourceIsObserved(currentStats) || !sourceIsObserved(previousStats)) continue;
      currentValue += Math.max(0, currentStats?.total_tokens ?? 0);
      previousValue += Math.max(0, previousStats?.total_tokens ?? 0);
      sources += 1;
    }
    return sources ? { current: currentValue, previous: previousValue, sources } : undefined;
  }, [scoped, previousScoped, selectedDay]);
  const totalDelta = comparableTotals
    ? comparableTotals.current - comparableTotals.previous
    : undefined;
  const totalChangeRate =
    totalDelta !== undefined && comparableTotals?.previous
      ? (totalDelta / comparableTotals.previous) * 100
      : undefined;
  const changeText = selectedDay
    ? '—'
    : totalDelta === undefined
      ? '—'
      : `${totalDelta > 0 ? '+' : ''}${compactNumber.format(totalDelta)}`;
  const changeCaption = selectedDay
    ? '所选日期不显示周期变化'
    : totalDelta === undefined
      ? '无可比数据'
      : totalChangeRate === undefined
        ? '上期为 0，变化率未定义'
        : `${totalChangeRate > 0 ? '+' : ''}${totalChangeRate.toFixed(1)}%`;
  const changeDetail = selectedDay
    ? '已聚焦单日'
    : comparableTotals
      ? `${comparableTotals.sources} 个双方均可观测来源`
      : '两期没有共同的可观测来源';
  const topProjectShare =
    periodTotal && projects.length
      ? (projects.slice(0, 3).reduce((sum, row) => sum + row.value, 0) / periodTotal) * 100
      : undefined;
  const sortedDays = useMemo(
    () =>
      Object.entries(daily)
        .filter(([, tokens]) => tokens > 0)
        .sort((a, b) => b[1] - a[1]),
    [daily],
  );
  const topDay = sortedDays[0];
  const topDayShare =
    periodTotal && sortedDays.length
      ? (sortedDays.slice(0, 3).reduce((sum, row) => sum + row[1], 0) / periodTotal) * 100
      : undefined;
  const observedSources = TOKEN_SOURCES.filter((source) =>
    sourceIsObserved(scoped?.sources[source]),
  ).length;
  const { workdayAverage, weekendAverage } = useMemo(() => {
    const workdayValues: number[] = [];
    const weekendValues: number[] = [];
    for (const date of dates) {
      const day = new Date(`${date}T00:00:00Z`).getUTCDay();
      (day === 0 || day === 6 ? weekendValues : workdayValues).push(daily[date] ?? 0);
    }
    const mean = (values: number[]) =>
      observedSources && values.length
        ? values.reduce((sum, value) => sum + value, 0) / values.length
        : undefined;
    return {
      workdayAverage: mean(workdayValues),
      weekendAverage: mean(weekendValues),
    };
  }, [daily, dates, observedSources]);
  const previousObserved = TOKEN_SOURCES.some((source) =>
    sourceIsObserved(previousScoped?.sources[source]),
  );
  const occupancy =
    contextPressure?.projectedTokens !== undefined && contextPressure.contextWindow
      ? contextPressure.projectedTokens / contextPressure.contextWindow
      : undefined;

  const toggleSource = useCallback((source: TokenSourceName) => {
    setSelectedSource((activeSource) => (activeSource === source ? '' : source));
  }, []);
  const handleDailyDatumSelect = useCallback(
    (day: string, source?: TokenSourceName) => {
      setSelectedDay(day);
      if (source) toggleSource(source);
    },
    [toggleSource],
  );

  function choosePreset(next: Preset, zone = timezone) {
    const range = presetRange(next, zone);
    setPreset(next);
    setStart(range.start);
    setEnd(range.end);
  }

  function exploreDay(day: string) {
    setSelectedDay(day);
    setView('explore');
    requestAnimationFrame(() => reportNav.current?.scrollIntoView({ block: 'start' }));
  }

  function downloadReport(format: 'json' | 'csv') {
    if (!current || !applied) return;
    const content =
      format === 'json'
        ? tokenReportJson(current, previous)
        : '\uFEFF' + tokenReportCsv(current, previous);
    const type = format === 'json' ? 'application/json' : 'text/csv;charset=utf-8';
    downloadBlob(
      new Blob([content], { type }),
      `token-usage-${applied.start}_${applied.end}.${format}`,
    );
  }

  async function runScan() {
    setError('');
    const dayCount =
      (new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) /
      86_400_000;
    if (!Number.isFinite(dayCount) || dayCount <= 0 || dayCount > 3660) {
      setError('请选择有效的日期区间，长度需在 1 至 3660 天之间。');
      return;
    }
    if (
      excludedProjectPrefixes.length > 20 ||
      excludedProjectPrefixes.some((prefix) => prefix.length > 100)
    ) {
      setError('最多配置 20 个前缀，每个前缀不超过 100 个字符。');
      return;
    }
    setBusy(true);
    try {
      if (!scan) throw new Error('请从已连接 DSH Host 的客户端界面使用 Token 分析。');
      try {
        window.localStorage.setItem(exclusionStorageKey, excludedProjectText);
      } catch {
        // Filtering still works for this scan if storage is unavailable.
      }
      const options: TokenScanOptions = { start, end, timezone, excludedProjectPrefixes };
      const result = await scan(options);
      setReport({ result, options });
      setSelectedDay('');
      setSelectedSource('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '扫描失败，请检查 Host 和日期范围。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tb-token-analysis">
      <section className="tb-card tb-token-intro">
        <div className="tb-token-filter-heading">
          <div>
            <h2>Token 使用分析</h2>
            <p>按日期、模型和会话查看本机 Agent 的 Token 用量。</p>
          </div>
          <details className="tb-token-scan-info">
            <summary>扫描范围与隐私</summary>
            <p>
              扫描 Codex、Claude Code、OpenCode、DeepSeek Harness、Pi 和 Antigravity 的会话日志。
              Host 本地解析固定目录中的日志，界面只接收聚合结果。
            </p>
          </details>
        </div>
        <div className="tb-token-switcher tb-token-presets" role="group" aria-label="快捷统计区间">
          {presets.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={preset === id}
              onClick={() => choosePreset(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="tb-token-range">
          <label className="tb-field">
            <span>开始日期（含）</span>
            <input
              type="date"
              value={start}
              onChange={(event) => {
                setStart(event.target.value);
                setPreset(undefined);
              }}
            />
          </label>
          <label className="tb-field">
            <span>结束日期（不含）</span>
            <input
              type="date"
              value={end}
              onChange={(event) => {
                setEnd(event.target.value);
                setPreset(undefined);
              }}
            />
          </label>
          <label className="tb-field">
            <span>统计时区</span>
            <select
              value={timezone}
              onChange={(event) => {
                setTimezone(event.target.value);
                if (preset) choosePreset(preset, event.target.value);
              }}
            >
              <option>Asia/Shanghai</option>
              <option>UTC</option>
              <option>America/Los_Angeles</option>
              <option>America/New_York</option>
              <option>Europe/London</option>
            </select>
          </label>
        </div>
        <details className="tb-token-exclusion-config">
          <summary>
            <span>项目过滤</span>
            <small>
              {excludedProjectPrefixes.length
                ? `排除 ${excludedProjectPrefixes.length} 个前缀`
                : '不排除项目'}
            </small>
          </summary>
          <label>
            <span className="tb-sr">排除项目名前缀</span>
            <textarea
              rows={2}
              value={excludedProjectText}
              disabled={busy}
              onChange={(event) => setExcludedProjectText(event.target.value)}
              placeholder="一个前缀一行，也可用逗号或分号分隔"
              aria-describedby="tb-token-exclusion-hint"
            />
            <small id="tb-token-exclusion-hint">
              按项目名开头过滤，忽略大小写；清空后不排除任何项目。默认：test-
            </small>
          </label>
        </details>
        <div className="tb-ai-footer">
          <span className="tb-token-filter-caption">
            {scan
              ? draftChanged
                ? '筛选条件已修改，当前仍显示上次扫描结果。'
                : '结果包含所选区间和前一等长区间。'
              : '未连接 DSH Host。请在 DSH 客户端工作台中打开此模块。'}
          </span>
          <button className="tb-primary" disabled={busy || !scan} onClick={() => void runScan()}>
            {busy ? 'Host 正在扫描…' : '扫描并分析'}
          </button>
        </div>
        {error && (
          <p className="tb-error" role="alert">
            {error}
          </p>
        )}
      </section>

      {(contextTimeline || contextBreakdown || contextPressure) && (
        <details className="tb-card tb-token-live">
          <summary>
            <strong>当前会话</strong>
            {occupancy === undefined ? (
              <span>查看会话诊断</span>
            ) : (
              <>
                <meter aria-label="预计上下文占用" min={0} max={1} value={Math.min(1, occupancy)} />
                <span>预计上下文占用 {(occupancy * 100).toFixed(1)}%</span>
              </>
            )}
          </summary>
          <CurrentSessionDiagnostics
            timeline={contextTimeline}
            breakdown={contextBreakdown}
            pressure={contextPressure}
          />
        </details>
      )}

      {busy && <ScanProgress />}

      {current && (
        <>
          <div className="tb-token-summary">
            <article className="tb-card">
              <span>{selectedDay ? '所选日期合计' : '当前周期合计'}</span>
              <strong>{observedSources ? compactNumber.format(currentTotal ?? 0) : '—'}</strong>
              <small>
                {observedSources ? `${number.format(currentTotal ?? 0)} tokens` : '无可观测数据'}
              </small>
              <small>{selectedDay || formatPeriod(current)}</small>
            </article>
            <article className="tb-card">
              <span>{selectedDay ? '日期筛选' : '上一等长周期'}</span>
              <strong>
                {selectedDay
                  ? '—'
                  : previousObserved
                    ? compactNumber.format(previousTotal ?? 0)
                    : '—'}
              </strong>
              <small>
                {selectedDay
                  ? '选择整期查看周期对比'
                  : previousObserved
                    ? `${number.format(previousTotal ?? 0)} tokens`
                    : '无可观测数据'}
              </small>
              <small>{previous ? formatPeriod(previous) : '未扫描'}</small>
            </article>
            <article className="tb-card">
              <span>可比来源变化</span>
              <strong>{changeText}</strong>
              <small>{changeCaption}</small>
              <small>{changeDetail}</small>
            </article>
            <article className="tb-card">
              <span>高峰日期</span>
              <strong>{topDay ? compactNumber.format(topDay[1]) : '—'}</strong>
              <small>{topDay?.[0] ?? '无每日数据'}</small>
            </article>
            <article className="tb-card">
              <span>来源覆盖</span>
              <strong>
                {observedSources} / {TOKEN_SOURCES.length}
              </strong>
              <small>可观测来源</small>
            </article>
          </div>
          <div className="tb-token-report-nav" ref={reportNav}>
            <div className="tb-token-switcher" role="group" aria-label="统计视图">
              {reportViews.map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="tb-token-downloads" role="group" aria-label="下载扫描结果">
              <button type="button" className="tb-button" onClick={() => downloadReport('csv')}>
                下载 CSV
              </button>
              <button type="button" className="tb-button" onClick={() => downloadReport('json')}>
                下载 JSON
              </button>
            </div>
          </div>
          {view === 'overview' && (
            <div className="tb-token-view">
              <section className="tb-card tb-token-section">
                <div className="tb-token-section-heading">
                  <div>
                    <h2>每日 Token 用量</h2>
                    <p>按来源堆叠，点击柱形查看当日明细</p>
                  </div>
                  <span className="tb-token-period-chip">{applied?.timezone}</span>
                </div>
                <DailyTrend
                  evidence={scoped ?? current}
                  dates={dates}
                  selectedDay={selectedDay}
                  onDaySelect={handleDailyDatumSelect}
                />
                <div className="tb-token-active-filters" aria-live="polite">
                  {selectedDay && (
                    <button type="button" onClick={() => setSelectedDay('')}>
                      {selectedDay} ×
                    </button>
                  )}
                  {selectedSource && (
                    <button type="button" onClick={() => setSelectedSource('')}>
                      {selectedSource} ×
                    </button>
                  )}
                  {!selectedDay && !selectedSource && (
                    <span>点击日期筛选；点击柱段同时筛选来源</span>
                  )}
                  {(selectedDay || selectedSource) && (
                    <button type="button" onClick={() => exploreDay(selectedDay)}>
                      查看明细
                    </button>
                  )}
                </div>
              </section>
              <section className="tb-card tb-token-section">
                <div className="tb-token-section-heading">
                  <div>
                    <h2>每日 Token 热力图</h2>
                    <p>颜色按每日用量分级，点击格子查看当日明细</p>
                  </div>
                  <span className="tb-token-period-chip">{applied?.timezone}</span>
                </div>
                <Heatmap
                  evidence={current}
                  dates={dates}
                  selectedDay={selectedDay}
                  onDaySelect={setSelectedDay}
                />
              </section>
              <div className="tb-token-columns tb-token-overview">
                <section className="tb-card tb-token-section">
                  <div className="tb-token-section-heading">
                    <div>
                      <h2>来源占比</h2>
                      <p>按当前周期内可观测的 token 总量计算</p>
                    </div>
                    <span className="tb-token-period-chip">
                      {applied?.start} — {applied?.end}（不含）
                    </span>
                  </div>
                  <SourceShare
                    evidence={current}
                    total={observedTotal(current) ?? 0}
                    onSourceSelect={toggleSource}
                  />
                  <p className="tb-token-footnote">
                    无日志或采集失败的来源不会按 0% 误标为已观测。
                  </p>
                </section>
                <section className="tb-card tb-token-section">
                  <div className="tb-token-section-heading">
                    <div>
                      <h2>周期变化</h2>
                      <p>当前区间与前一等长区间</p>
                    </div>
                    <span className="tb-token-period-chip">份额差以 pp 表示</span>
                  </div>
                  <SourceTable current={scoped ?? current} previous={previousScoped} />
                  <p className="tb-token-footnote">
                    占比各自在当期已观测来源中归一；若两期来源覆盖不同，占比变化也会受覆盖变化影响。
                  </p>
                </section>
              </div>
              <TokenExplore
                evidence={current}
                dates={dates}
                day={selectedDay}
                onDayChange={setSelectedDay}
                source={selectedSource}
                onSourceChange={setSelectedSource}
                mode="top-sessions"
                onOpenDetails={() => setView('explore')}
              />
            </div>
          )}
          {view === 'explore' && (
            <TokenExplore
              key={applied ? JSON.stringify(applied) : 'initial'}
              evidence={current}
              dates={dates}
              day={selectedDay}
              onDayChange={setSelectedDay}
              source={selectedSource}
              onSourceChange={setSelectedSource}
            />
          )}
          {view === 'distribution' && (
            <div className="tb-token-view">
              <div className="tb-token-columns">
                <section className="tb-card tb-token-section">
                  <div className="tb-token-section-heading">
                    <div>
                      <h2>小时分布</h2>
                      <p>按统计时区归并到 24 小时</p>
                    </div>
                  </div>
                  <HourlyTrend evidence={scoped ?? current} />
                </section>
                <section className="tb-card tb-token-section">
                  <div className="tb-token-section-heading">
                    <div>
                      <h2>Token 构成</h2>
                      <p>各来源分项内部占比，不与总量混算</p>
                    </div>
                  </div>
                  <EComposition evidence={scoped ?? current} />
                </section>
              </div>
              <section className="tb-card tb-token-section">
                <div className="tb-token-section-heading">
                  <div>
                    <h2>用量集中度</h2>
                    <p>帮助识别主要项目与峰值日期</p>
                  </div>
                </div>
                <div className="tb-token-insight-grid">
                  <article>
                    <span>Top 3 项目占比</span>
                    <strong>
                      {topProjectShare === undefined ? '—' : `${topProjectShare.toFixed(1)}%`}
                    </strong>
                  </article>
                  <article>
                    <span>Top 3 日期占比</span>
                    <strong>
                      {topDayShare === undefined ? '—' : `${topDayShare.toFixed(1)}%`}
                    </strong>
                  </article>
                  <article>
                    <span>工作日均值</span>
                    <strong>
                      {workdayAverage === undefined ? '—' : compactNumber.format(workdayAverage)}
                    </strong>
                    <small>tokens / 日</small>
                  </article>
                  <article>
                    <span>周末均值</span>
                    <strong>
                      {weekendAverage === undefined ? '—' : compactNumber.format(weekendAverage)}
                    </strong>
                    <small>tokens / 日</small>
                  </article>
                </div>
                <p className="tb-token-footnote">
                  日均值按所选日历日计算；来源缺失或覆盖不完整时，日均值与集中度只反映已观测数据，可能偏低。
                </p>
                {sortedDays.length ? (
                  <div className="tb-token-top-days">
                    <strong>峰值日期</strong>
                    {sortedDays.slice(0, 3).map(([day, value]) => (
                      <div key={day}>
                        <button
                          type="button"
                          className="tb-token-day-link"
                          onClick={() => exploreDay(day)}
                        >
                          {day}
                        </button>
                        <b>{number.format(value)}</b>
                        <small>
                          {periodTotal ? `${((value / periodTotal) * 100).toFixed(1)}%` : '—'}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="tb-hint">当前区间没有每日数据。</p>
                )}
              </section>
            </div>
          )}
          {view === 'coverage' && (
            <div className="tb-token-columns">
              <section className="tb-card tb-token-section">
                <div className="tb-token-section-heading">
                  <div>
                    <h2>会话与 usage 活动</h2>
                    <p>不同 Agent 的事件粒度不同，均值仅作活动量参考</p>
                  </div>
                </div>
                <div className="tb-token-activity-table-wrap">
                  <table className="tb-token-activity-table">
                    <thead>
                      <tr>
                        <th>来源</th>
                        <th>会话 / 日志</th>
                        <th>Usage 事件</th>
                        <th>Tokens / 事件</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TOKEN_SOURCES.map((source) => {
                        const stats = current.sources[source];
                        const observed = sourceIsObserved(stats);
                        const events = stats?.usage_events ?? 0;
                        const sessions = stats?.sessions_with_usage ?? stats?.files_with_usage ?? 0;
                        return (
                          <tr key={source}>
                            <th scope="row">
                              <span className="tb-token-source-label">
                                <i style={{ background: sourceColors[source] }} />
                                {source}
                              </span>
                            </th>
                            <td>{observed ? number.format(sessions) : '—'}</td>
                            <td>{observed ? number.format(events) : '—'}</td>
                            <td>
                              {observed && events
                                ? number.format(Math.round((stats?.total_tokens ?? 0) / events))
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="tb-card tb-token-section">
                <div className="tb-token-section-heading">
                  <div>
                    <h2>采集覆盖与异常</h2>
                    <p>显示扫描文件、可计量会话与诊断信息</p>
                  </div>
                </div>
                <Coverage evidence={current} />
              </section>
            </div>
          )}
          <p className="tb-token-disclaimer">
            统计反映 DSH Host 本机日志中的 Token 用量。不同 Agent 的总量、缓存和 usage
            统计口径可能不同。
          </p>
        </>
      )}
    </div>
  );
}
