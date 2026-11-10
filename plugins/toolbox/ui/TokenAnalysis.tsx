import { useEffect, useMemo, useState } from 'react';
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
} from '../src/logic/token-report';
import { useTokenScan } from './token-scan-context';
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

function defaultWeek(): { start: string; end: string } {
  const today = localDate('Asia/Shanghai');
  const [year, month, day] = today.split('-').map(Number);
  const weekday = new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay();
  const thisMonday = shiftDate(today, -((weekday + 6) % 7));
  return { start: shiftDate(thisMonday, -7), end: thisMonday };
}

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

function projectSourceRows(evidence: TokenEvidence) {
  return TOKEN_SOURCES.flatMap((source) => {
    const stats = evidence.sources[source];
    if (!sourceIsObserved(stats)) return [];
    return Object.entries(stats?.projects ?? {}).map(([name, value]) => ({ source, name, value }));
  }).sort((a, b) => b.value - a.value);
}

function DailyHeatmap({ evidence, dates }: { evidence: TokenEvidence; dates: string[] }) {
  return <Heatmap evidence={evidence} dates={dates} />;
}

function ShareChart({ evidence, total }: { evidence: TokenEvidence; total: number }) {
  return <SourceShare evidence={evidence} total={total} />;
}

function DailyStackChart({ evidence, dates }: { evidence: TokenEvidence; dates: string[] }) {
  return <DailyTrend evidence={evidence} dates={dates} />;
}

function HourlyChart({ evidence }: { evidence: TokenEvidence }) {
  return <HourlyTrend evidence={evidence} />;
}

function CompositionChart({ evidence }: { evidence: TokenEvidence }) {
  return <EComposition evidence={evidence} />;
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
                    {now?.status ?? '未包含'}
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
                {stats?.status ?? '未扫描'}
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

export function TokenAnalysis() {
  const initial = useMemo(defaultWeek, []);
  const scan = useTokenScan();
  const [current, setCurrent] = useState<TokenEvidence>();
  const [previous, setPrevious] = useState<TokenEvidence>();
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
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    if (!busy) {
      setElapsedSeconds(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(
      () => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [busy]);
  const daily = useMemo(() => (current ? getDailyTotals(current) : {}), [current]);
  const dates = useMemo(() => dateRange(start, end), [start, end]);
  const topDay = Object.entries(daily).sort((a, b) => b[1] - a[1])[0];
  const projects = useMemo(() => (current ? getProjectTotals(current) : []), [current]);
  const projectRows = useMemo(
    () => (current ? projectSourceRows(current).slice(0, 20) : []),
    [current],
  );
  const currentTotal = observedTotal(current);
  const previousTotal = observedTotal(previous);
  const comparableTotals = useMemo(() => {
    if (!current || !previous) return undefined;
    let currentValue = 0;
    let previousValue = 0;
    let sources = 0;
    for (const source of TOKEN_SOURCES) {
      const currentStats = current.sources[source];
      const previousStats = previous.sources[source];
      if (!sourceIsObserved(currentStats) || !sourceIsObserved(previousStats)) continue;
      currentValue += Math.max(0, currentStats?.total_tokens ?? 0);
      previousValue += Math.max(0, previousStats?.total_tokens ?? 0);
      sources += 1;
    }
    return { current: currentValue, previous: previousValue, sources };
  }, [current, previous]);
  const totalDelta = comparableTotals
    ? comparableTotals.current - comparableTotals.previous
    : undefined;
  const totalChangeRate =
    totalDelta !== undefined && comparableTotals?.previous
      ? (totalDelta / comparableTotals.previous) * 100
      : undefined;
  const topProjectShare =
    currentTotal && projects.length
      ? (projects.slice(0, 3).reduce((sum, row) => sum + row.value, 0) / currentTotal) * 100
      : undefined;
  const sortedDays = Object.entries(daily).sort((a, b) => b[1] - a[1]);
  const topDayShare =
    currentTotal && sortedDays.length
      ? (sortedDays.slice(0, 3).reduce((sum, row) => sum + row[1], 0) / currentTotal) * 100
      : undefined;
  const workdayValues: number[] = [];
  const weekendValues: number[] = [];
  for (const date of dates) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    (day === 0 || day === 6 ? weekendValues : workdayValues).push(daily[date] ?? 0);
  }
  const mean = (values: number[]) =>
    values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;
  const workdayAverage = mean(workdayValues);
  const weekendAverage = mean(weekendValues);
  const observedSources = TOKEN_SOURCES.filter((source) =>
    sourceIsObserved(current?.sources[source]),
  ).length;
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
    setCurrent(undefined);
    setPrevious(undefined);
    try {
      if (!scan) throw new Error('请从已连接 DSH Host 的客户端界面使用 Token 分析。');
      try {
        window.localStorage.setItem(exclusionStorageKey, excludedProjectText);
      } catch {
        // Filtering still works for this scan if storage is unavailable.
      }
      const options: TokenScanOptions = { start, end, timezone, excludedProjectPrefixes };
      const result = await scan(options);
      setCurrent(result.current);
      setPrevious(result.previous);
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
            <p>设置统计区间后，一键扫描 DSH Host 可访问的本机 Agent 会话日志。</p>
          </div>
          <details className="tb-token-scan-info">
            <summary>扫描范围与隐私</summary>
            <p>
              扫描 Codex、Claude Code、OpenCode、DeepSeek Harness 与 Pi 的默认日志目录。原始日志只在
              Host 本地解析，界面只接收聚合结果；不能选择或提交任意路径。
            </p>
          </details>
        </div>
        <div className="tb-token-range">
          <label className="tb-field">
            <span>开始日期（含）</span>
            <input
              type="date"
              value={start}
              onChange={(event) => {
                setStart(event.target.value);
                setCurrent(undefined);
                setPrevious(undefined);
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
                setCurrent(undefined);
                setPrevious(undefined);
              }}
            />
          </label>
          <label className="tb-field">
            <span>统计时区</span>
            <select
              value={timezone}
              onChange={(event) => {
                setTimezone(event.target.value);
                setCurrent(undefined);
                setPrevious(undefined);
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
              ? `本次将排除：${parseExcludedProjectPrefixes(excludedProjectText).join('、') || '无'}`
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

      {busy && (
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
      )}

      {current && (
        <>
          <div className="tb-token-summary">
            <article className="tb-card">
              <span>当前周期合计</span>
              <strong>{compactNumber.format(currentTotal ?? 0)}</strong>
              <small>{number.format(currentTotal ?? 0)} tokens</small>
              <small>{formatPeriod(current)}</small>
            </article>
            <article className="tb-card">
              <span>上一等长周期</span>
              <strong>{compactNumber.format(previousTotal ?? 0)}</strong>
              <small>{number.format(previousTotal ?? 0)} tokens</small>
              <small>{previous ? formatPeriod(previous) : '未扫描'}</small>
            </article>
            <article className="tb-card">
              <span>可比来源变化</span>
              <strong>
                {totalDelta === undefined
                  ? '—'
                  : `${totalDelta > 0 ? '+' : ''}${compactNumber.format(totalDelta)}`}
              </strong>
              <small>
                {totalChangeRate === undefined
                  ? totalDelta === undefined
                    ? '无可比数据'
                    : '上期为 0，变化率未定义'
                  : `${totalChangeRate > 0 ? '+' : ''}${totalChangeRate.toFixed(1)}%`}
              </small>
              <small>
                {comparableTotals
                  ? `${comparableTotals.sources} 个双方均可观测来源`
                  : '缺少上一周期数据'}
              </small>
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
              <small>有可计量 usage 的来源</small>
            </article>
          </div>
          <div className="tb-token-columns tb-token-overview">
            <section className="tb-card tb-token-section">
              <div className="tb-token-section-heading">
                <div>
                  <h2>来源占比</h2>
                  <p>按当前周期内可观测的 token 总量计算</p>
                </div>
                <span className="tb-token-period-chip">
                  {start} — {end}（不含）
                </span>
              </div>
              <ShareChart evidence={current} total={currentTotal ?? 0} />
              <p className="tb-token-footnote">无日志或采集失败的来源不会按 0% 误标为已观测。</p>
            </section>
            <section className="tb-card tb-token-section">
              <div className="tb-token-section-heading">
                <div>
                  <h2>周期变化</h2>
                  <p>当前区间与前一等长区间</p>
                </div>
                <span className="tb-token-period-chip">份额差以 pp 表示</span>
              </div>
              <SourceTable current={current} previous={previous} />
              <p className="tb-token-footnote">
                占比各自在当期已观测来源中归一；若两期来源覆盖不同，占比变化也会受覆盖变化影响。
              </p>
            </section>
          </div>
          <section className="tb-card tb-token-section">
            <div className="tb-token-section-heading">
              <div>
                <h2>每日 Token 热力图</h2>
                <p>每格代表一天，颜色由浅到深表示当日用量由低到高</p>
              </div>
              <span className="tb-token-period-chip">{timezone}</span>
            </div>
            <DailyHeatmap evidence={current} dates={dates} />
          </section>
          <section className="tb-card tb-token-section">
            <div className="tb-token-section-heading">
              <div>
                <h2>每日 Token 用量</h2>
                <p>按来源堆叠；悬停柱形可查看当日总量</p>
              </div>
              <span className="tb-token-period-chip">{timezone}</span>
            </div>
            <DailyStackChart evidence={current} dates={dates} />
          </section>
          <div className="tb-token-columns">
            <section className="tb-card tb-token-section">
              <div className="tb-token-section-heading">
                <div>
                  <h2>小时分布</h2>
                  <p>按统计时区归并到 24 小时</p>
                </div>
              </div>
              <HourlyChart evidence={current} />
            </section>
            <section className="tb-card tb-token-section">
              <div className="tb-token-section-heading">
                <div>
                  <h2>Token 构成</h2>
                  <p>各来源分项内部占比，不与总量混算</p>
                </div>
              </div>
              <CompositionChart evidence={current} />
            </section>
          </div>
          <div className="tb-token-columns">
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
                  <strong>{topDayShare === undefined ? '—' : `${topDayShare.toFixed(1)}%`}</strong>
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
                      <span>{day}</span>
                      <b>{number.format(value)}</b>
                      <small>
                        {currentTotal ? `${((value / currentTotal) * 100).toFixed(1)}%` : '—'}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="tb-hint">当前区间没有每日数据。</p>
              )}
            </section>
            <section className="tb-card tb-token-section">
              <div className="tb-token-section-heading">
                <div>
                  <h2>项目分布</h2>
                  <p>前 20 个来源 / 项目组合，项目名重复时保留来源归属</p>
                </div>
                <span className="tb-token-period-chip">Top 20</span>
              </div>
              {projectRows.length ? (
                <div className="tb-token-project-table-wrap">
                  <table className="tb-token-project-table">
                    <thead>
                      <tr>
                        <th>来源</th>
                        <th>项目</th>
                        <th>Tokens</th>
                        <th>占总量</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projectRows.map((project) => {
                        const share = currentTotal ? (project.value / currentTotal) * 100 : 0;
                        return (
                          <tr key={`${project.source}:${project.name}`}>
                            <td>
                              <span className="tb-token-source-label">
                                <i style={{ background: sourceColors[project.source] }} />
                                {project.source}
                              </span>
                            </td>
                            <td title={project.name}>{project.name}</td>
                            <td>{number.format(project.value)}</td>
                            <td>
                              <div className="tb-token-project-share">
                                <i
                                  style={{
                                    width: `${share}%`,
                                    background: sourceColors[project.source],
                                  }}
                                />
                                <span>{share.toFixed(1)}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="tb-hint">没有项目拆分数据。</p>
              )}
            </section>
          </div>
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
          <p className="tb-token-disclaimer">
            统计来自 DSH Host 本机日志中的 token 活动，不代表账单或成本。不同 Agent 对
            total、缓存分项和 usage
            事件的定义不完全相同；成本估算需有可验证的模型与价格信息，本面板不从 token
            数量推算费用。
          </p>
        </>
      )}
    </div>
  );
}
