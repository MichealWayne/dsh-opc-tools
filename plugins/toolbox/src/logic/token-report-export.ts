import { sourceIsObserved, TOKEN_SOURCES, type TokenEvidence } from './token-report.js';

function exportEvidence(evidence: TokenEvidence) {
  return {
    period: evidence.period,
    filters: evidence.filters,
    sources: TOKEN_SOURCES.map((source) => {
      const stats = evidence.sources[source];
      const observed = sourceIsObserved(stats);
      return {
        source,
        status: stats?.status ?? 'not-selected',
        observed,
        files_scanned: stats?.files_scanned,
        sessions_with_usage: observed ? stats?.sessions_with_usage : undefined,
        usage_events: observed ? stats?.usage_events : undefined,
        error_count: stats?.errors?.length ?? 0,
        tokens: observed
          ? {
              total: stats?.total_tokens,
              input: stats?.input_tokens,
              output: stats?.output_tokens,
              cache_read: stats?.cache_read_tokens,
              cache_write: stats?.cache_write_tokens,
              daily: stats?.daily,
              hourly: stats?.hourly,
              projects: stats?.projects,
              breakdown: stats?.breakdown,
            }
          : undefined,
      };
    }),
  };
}

export function tokenReportJson(current: TokenEvidence, previous?: TokenEvidence): string {
  return JSON.stringify(
    {
      version: 1,
      current: exportEvidence(current),
      previous: previous && exportEvidence(previous),
    },
    null,
    2,
  );
}

export function tokenReportCsv(current: TokenEvidence, previous?: TokenEvidence): string {
  const rows: Array<Array<string | number | boolean | undefined>> = [
    [
      'period',
      'start_inclusive',
      'end_exclusive',
      'timezone',
      'day',
      'source',
      'status',
      'observed',
      'total_tokens',
      'input_tokens',
      'output_tokens',
      'cache_read_tokens',
      'cache_write_tokens',
    ],
  ];
  for (const [name, evidence] of [
    ['current', current],
    ['previous', previous],
  ] as const) {
    if (!evidence) continue;
    const report = exportEvidence(evidence);
    for (const entry of report.sources) {
      const { tokens } = entry;
      const period = [
        name,
        report.period?.start,
        report.period?.end_exclusive,
        report.period?.timezone,
      ];
      const source = [entry.source, entry.status, entry.observed];
      rows.push([
        ...period,
        '',
        ...source,
        tokens?.total,
        tokens?.input,
        tokens?.output,
        tokens?.cache_read,
        tokens?.cache_write,
      ]);
      for (const [day, total] of Object.entries(tokens?.daily ?? {}).sort(([a], [b]) =>
        a.localeCompare(b),
      )) {
        rows.push([...period, day, ...source, total, undefined, undefined, undefined, undefined]);
      }
    }
  }
  return (
    rows
      .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\r\n') + '\r\n'
  );
}
