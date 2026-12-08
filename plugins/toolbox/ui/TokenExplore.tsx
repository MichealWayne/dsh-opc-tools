import { useState } from 'react';
import {
  sourceIsObserved,
  TOKEN_BREAKDOWN_LIMIT,
  TOKEN_SOURCES,
  type TokenEvidence,
  type TokenSourceName,
} from '../src/logic/token-report';
import { sourceColors } from './TokenCharts';
import { Field } from './shared';

const number = new Intl.NumberFormat('zh-CN');
const dimensions = [
  ['models', '模型'],
  ['projects', '项目'],
  ['sessions', '会话'],
] as const;
type Dimension = (typeof dimensions)[number][0];
type DetailRow = { source: TokenSourceName; label: string; tokens: number; project?: string };

export function TokenExplore({
  evidence,
  dates,
  day,
  onDayChange,
  source,
  onSourceChange,
  mode = 'full',
  onOpenDetails,
}: {
  evidence: TokenEvidence;
  dates: string[];
  day: string;
  onDayChange: (day: string) => void;
  source: TokenSourceName | '';
  onSourceChange: (source: TokenSourceName | '') => void;
  mode?: 'full' | 'top-sessions';
  onOpenDetails?: () => void;
}) {
  const [dimension, setDimension] = useState<Dimension>(
    mode === 'top-sessions' ? 'sessions' : 'models',
  );
  const observed = TOKEN_SOURCES.filter((name) => sourceIsObserved(evidence.sources[name]));
  const activeSource = source && observed.includes(source) ? source : '';
  const selectedSources = activeSource ? [activeSource] : observed;
  const total = selectedSources.reduce((sum, name) => {
    const stats = evidence.sources[name];
    return sum + (day ? (stats?.daily?.[day] ?? 0) : (stats?.total_tokens ?? 0));
  }, 0);
  const rows = selectedSources
    .flatMap<DetailRow>((name) => {
      const stats = evidence.sources[name];
      const breakdown = day ? stats?.breakdown?.days[day] : stats?.breakdown?.period;
      if (dimension === 'sessions') {
        return (breakdown?.sessions ?? []).map((session) => ({
          source: name,
          label: `会话 #${session.number}`,
          project: session.project,
          tokens: session.tokens,
        }));
      }
      const entries =
        breakdown?.[dimension] ??
        (dimension === 'projects' && !day ? Object.entries(stats?.projects ?? {}) : []);
      return entries.map(([label, tokens]) => ({
        source: name,
        label,
        tokens,
        project: undefined,
      }));
    })
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, mode === 'top-sessions' ? 5 : TOKEN_BREAKDOWN_LIMIT);
  const dimensionLabel = dimensions.find(([id]) => id === dimension)?.[1];

  return (
    <section className="tb-card tb-token-section tb-token-explore" aria-label="用量明细">
      <div className="tb-token-section-heading">
        <div>
          <h2>{mode === 'top-sessions' ? '高用量会话' : '用量明细'}</h2>
          <p>
            {day || '整个统计周期'} · {number.format(total)} tokens
          </p>
        </div>
      </div>
      {mode === 'full' && (
        <div className="tb-token-explore-controls">
          <div className="tb-token-switcher" role="group" aria-label="明细维度">
            {dimensions.map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={id === dimension}
                onClick={() => setDimension(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <Field label="日期">
            <select value={day} onChange={(event) => onDayChange(event.target.value)}>
              <option value="">整个周期</option>
              {dates.map((date) => (
                <option key={date}>{date}</option>
              ))}
            </select>
          </Field>
          <Field label="Agent">
            <select
              value={activeSource}
              onChange={(event) => {
                const value = event.target.value;
                onSourceChange(observed.find((name) => name === value) ?? '');
              }}
            >
              <option value="">全部来源</option>
              {observed.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
        </div>
      )}
      {rows.length > 0 ? (
        <div className="tb-table-wrap">
          <table className="tb-token-detail-table">
            <thead>
              <tr>
                <th scope="col">{dimensionLabel}</th>
                <th scope="col">来源</th>
                {dimension === 'sessions' && <th scope="col">项目</th>}
                <th scope="col">Tokens</th>
                <th scope="col">占筛选总量</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.source}:${row.label}`}>
                  <th scope="row">{row.label === 'unknown' ? '未知' : row.label}</th>
                  <td>
                    <span className="tb-token-source-label">
                      <i style={{ background: sourceColors[row.source] }} />
                      {row.source}
                    </span>
                  </td>
                  {dimension === 'sessions' && (
                    <td>{row.project === 'unknown' ? '未知' : row.project}</td>
                  )}
                  <td>{number.format(row.tokens)}</td>
                  <td>{total ? `${((row.tokens / total) * 100).toFixed(1)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="tb-hint">此筛选范围暂无{dimensionLabel}明细。</p>
      )}
      <p className="tb-token-footnote">
        {mode === 'top-sessions' ? (
          <button type="button" className="tb-button" onClick={onOpenDetails}>
            查看完整明细
          </button>
        ) : (
          <>仅列用量最高的 {TOKEN_BREAKDOWN_LIMIT} 项。会话编号属于本次扫描。</>
        )}
      </p>
    </section>
  );
}
