import { decompress } from 'fzstd';

export const TOKEN_SOURCES = [
  'Codex',
  'Claude Code',
  'OpenCode',
  'DeepSeek Harness',
  'Pi',
] as const;

export type TokenSourceName = (typeof TOKEN_SOURCES)[number];
export type TokenSourceStats = {
  status?: string;
  total_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  usage_events?: number;
  sessions_with_usage?: number;
  files_scanned?: number;
  files_with_usage?: number;
  snapshot_decreases?: number;
  daily?: Record<string, number>;
  hourly?: Record<string, number>;
  projects?: Record<string, number>;
  errors?: Array<{ error?: string; warning?: string; path?: string }>;
};

export type TokenEvidence = {
  period?: { start?: string; end_exclusive?: string; timezone?: string };
  sources: Partial<Record<TokenSourceName, TokenSourceStats>>;
  filters?: { excluded_project_prefixes?: string[]; included_projects?: string[] };
};

export type TokenScanResult = { current: TokenEvidence; previous: TokenEvidence };
export type TokenScanOptions = {
  start: string;
  end: string;
  timezone: string;
  excludedProjectPrefixes?: string[];
};
export type TokenLogFile = {
  name: string;
  webkitRelativePath?: string;
  stream(): ReadableStream<Uint8Array>;
  arrayBuffer(): Promise<ArrayBuffer>;
};
export type TokenFileSet = Partial<Record<TokenSourceName, TokenLogFile[]>>;
export type TokenSqlStatement = {
  bind(values: unknown[]): void;
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  free(): void;
};
export type TokenSqlDatabase = {
  exec(statement: string): Array<{ values: unknown[][] }>;
  prepare(statement: string): TokenSqlStatement;
  close(): void;
};
export type TokenSqlEngine = { Database: new (data?: Uint8Array) => TokenSqlDatabase };
export type TokenSqlLoader = () => Promise<TokenSqlEngine>;

type Window = { start: number; end: number; labelStart: string; labelEnd: string };
type Buckets = {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
};
type MutableStats = TokenSourceStats & {
  daily: Record<string, number>;
  hourly: Record<string, number>;
  projects: Record<string, number>;
  errors: Array<{ error?: string; warning?: string; path?: string }>;
};

export const DEFAULT_EXCLUDED_PROJECT_PREFIXES = ['test-'] as const;
const encoder = new TextDecoder();
const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const maxCachedTimezones = 16;

function dateFormatter(timezone: string): Intl.DateTimeFormat {
  const cached = dateFormatterCache.get(timezone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  if (dateFormatterCache.size >= maxCachedTimezones)
    dateFormatterCache.delete(dateFormatterCache.keys().next().value!);
  dateFormatterCache.set(timezone, formatter);
  return formatter;
}

function parseJsonLines(text: string): Record<string, any>[] {
  const rows: Record<string, any>[] = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    try {
      const row = JSON.parse(line);
      if (row && typeof row === 'object' && !Array.isArray(row)) rows.push(row);
    } catch {
      // Ignore malformed records and keep the rest of the compressed log.
    }
  }
  return rows;
}

function dateAtZone(dateText: string, timezone: string): number {
  const [year, month, day] = dateText.split('-').map(Number);
  const desiredUtc = Date.UTC(year!, month! - 1, day!);
  let candidate = desiredUtc;
  for (let i = 0; i < 3; i++) {
    const parts = dateFormatter(timezone).formatToParts(new Date(candidate));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const actualUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    const offset = actualUtc - candidate;
    const next = desiredUtc - offset;
    if (next === candidate) break;
    candidate = next;
  }
  return candidate;
}

function shiftDate(dateText: string, days: number): string {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
}

function makeWindow(startDate: string, endDate: string, timezone: string): Window {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new Error('请选择有效的开始和结束日期。');
  }
  const start = dateAtZone(startDate, timezone);
  const end = dateAtZone(endDate, timezone);
  if (end <= start) {
    throw new Error('结束日期必须晚于开始日期；结束日期不包含在统计区间内。');
  }
  return {
    start,
    end,
    labelStart: startDate,
    labelEnd: endDate,
  };
}

function zonedParts(timestamp: number, timezone: string): Record<string, string> {
  return Object.fromEntries(
    dateFormatter(timezone)
      .formatToParts(new Date(timestamp))
      .map((part) => [part.type, part.value]),
  );
}

function blankStats(filesScanned: number): MutableStats {
  return {
    status: filesScanned ? 'available' : 'not-selected',
    files_scanned: filesScanned,
    files_with_usage: 0,
    sessions_with_usage: 0,
    usage_events: 0,
    total_tokens: 0,
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
    daily: {},
    hourly: {},
    projects: {},
    errors: [],
  };
}

function nonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

function sumBuckets(buckets: Partial<Buckets>): number {
  return Object.values(buckets).reduce((total, value) => total + nonNegative(value), 0);
}

function included(project: string, excludedPrefixes: readonly string[]): boolean {
  const normalized = project.toLowerCase();
  return !excludedPrefixes.some((prefix) => normalized.startsWith(prefix.toLowerCase()));
}

function projectFromPath(file: TokenLogFile): string {
  const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
  const segments = relative.split('/').filter(Boolean);
  return segments.length > 1 ? segments.at(-2) || 'unknown' : 'unknown';
}

function record(
  stats: MutableStats,
  project: string,
  timestamp: number,
  buckets: Partial<Buckets>,
  totalOverride: number | undefined,
  window: Window,
  timezone: string,
): boolean {
  if (!Number.isFinite(timestamp) || timestamp < window.start || timestamp >= window.end)
    return false;
  const parts = zonedParts(timestamp, timezone);
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = `${parts.hour}:00`;
  const amount = totalOverride === undefined ? sumBuckets(buckets) : nonNegative(totalOverride);
  stats.total_tokens = (stats.total_tokens ?? 0) + amount;
  stats.input_tokens = (stats.input_tokens ?? 0) + nonNegative(buckets.input_tokens);
  stats.output_tokens = (stats.output_tokens ?? 0) + nonNegative(buckets.output_tokens);
  stats.cache_read_tokens = (stats.cache_read_tokens ?? 0) + nonNegative(buckets.cache_read_tokens);
  stats.cache_write_tokens =
    (stats.cache_write_tokens ?? 0) + nonNegative(buckets.cache_write_tokens);
  stats.daily[day] = (stats.daily[day] ?? 0) + amount;
  stats.hourly[hour] = (stats.hourly[hour] ?? 0) + amount;
  stats.projects[project] = (stats.projects[project] ?? 0) + amount;
  stats.usage_events = (stats.usage_events ?? 0) + 1;
  return true;
}

async function* fileJsonLines(file: TokenLogFile): AsyncGenerator<Record<string, any>> {
  const reader = file.stream().getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += value ? decoder.decode(value, { stream: !done }) : '';
      if (done && !value) buffer += decoder.decode();
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        try {
          const row = JSON.parse(line);
          if (row && typeof row === 'object' && !Array.isArray(row)) yield row;
        } catch {
          // Skip malformed or truncated records and keep scanning the file.
        }
        newline = buffer.indexOf('\n');
      }
      if (done) break;
    }
    if (buffer) {
      try {
        const row = JSON.parse(buffer);
        if (row && typeof row === 'object' && !Array.isArray(row)) yield row;
      } catch {
        // Ignore an incomplete final record.
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function firstJsonLine(
  file: TokenLogFile,
  predicate: (row: Record<string, any>) => boolean,
): Promise<Record<string, any> | undefined> {
  for await (const row of fileJsonLines(file)) if (predicate(row)) return row;
  return undefined;
}

function timestamp(value: unknown, timezone: string): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value))
    return value < 10_000_000_000 ? value * 1000 : value;
  if (typeof value !== 'string') return undefined;
  const hasZone = /(?:Z|[+-]\d\d(?::?\d\d)?)$/i.test(value);
  if (hasZone) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  const local = value.match(/^(\d{4}-\d\d-\d\d)[ T](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?$/);
  if (!local) return undefined;
  return (
    dateAtZone(local[1]!, timezone) +
    Number(local[2]) * 3_600_000 +
    Number(local[3]) * 60_000 +
    Number(local[4] ?? 0) * 1000 +
    Number(`0.${local[5] ?? '0'}`) * 1000
  );
}

async function collectCodex(
  files: TokenLogFile[],
  windows: Window[],
  stats: MutableStats[],
  timezone: string,
  excludedPrefixes: readonly string[],
) {
  const seen = new Set<string>();
  const eligible: Array<{ file: TokenLogFile; project: string }> = [];
  for (const file of files.filter((entry) => entry.name.endsWith('.jsonl'))) {
    try {
      const meta = (await firstJsonLine(file, (row) => row.type === 'session_meta'))?.payload ?? {};
      const id = meta.id ?? meta.session_id;
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      const project = meta.cwd?.split(/[\\/]/).filter(Boolean).at(-1) || projectFromPath(file);
      if (included(project, excludedPrefixes)) eligible.push({ file, project });
    } catch (error) {
      stats.forEach((row) => row.errors!.push({ path: file.name, error: String(error) }));
    }
  }
  for (const { file, project } of eligible) {
    try {
      let prior: Record<string, number> | undefined;
      const used = windows.map(() => false);
      for await (const row of fileJsonLines(file)) {
        const payload = row.payload ?? {};
        if (row.type !== 'event_msg' || payload.type !== 'token_count') continue;
        const raw = payload.info?.total_token_usage;
        if (!raw || typeof raw !== 'object') continue;
        const current = Object.fromEntries(
          Object.entries(raw).filter(([, value]) => typeof value === 'number'),
        ) as Record<string, number>;
        const delta = Object.fromEntries(
          [...new Set([...Object.keys(prior ?? {}), ...Object.keys(current)])].map((key) => [
            key,
            (current[key] ?? 0) - (prior?.[key] ?? 0),
          ]),
        );
        if (Object.values(delta).some((value) => value < 0)) {
          for (const rowStats of stats)
            rowStats.snapshot_decreases = (rowStats.snapshot_decreases ?? 0) + 1;
        }
        prior = current;
        const ts = timestamp(row.timestamp, timezone);
        for (let index = 0; index < windows.length; index++) {
          used[index] =
            record(
              stats[index]!,
              project,
              ts ?? Number.NaN,
              {
                input_tokens: delta.input_tokens,
                output_tokens: delta.output_tokens,
              },
              undefined,
              windows[index]!,
              timezone,
            ) || used[index]!;
        }
      }
      for (let index = 0; index < used.length; index++) {
        if (used[index]) {
          const rowStats = stats[index]!;
          rowStats.files_with_usage = (rowStats.files_with_usage ?? 0) + 1;
          rowStats.sessions_with_usage = (rowStats.sessions_with_usage ?? 0) + 1;
        }
      }
    } catch (error) {
      stats.forEach((row) => row.errors!.push({ path: file.name, error: String(error) }));
    }
  }
}

async function collectClaude(
  files: TokenLogFile[],
  windows: Window[],
  stats: MutableStats[],
  timezone: string,
  excludedPrefixes: readonly string[],
) {
  for (const file of files.filter((entry) => entry.name.endsWith('.jsonl'))) {
    try {
      const cwd = (await firstJsonLine(file, (row) => Boolean(row.cwd)))?.cwd;
      const project = cwd?.split(/[\\/]/).filter(Boolean).at(-1) || projectFromPath(file);
      if (!included(project, excludedPrefixes)) continue;
      const used = windows.map(() => false);
      for await (const row of fileJsonLines(file)) {
        const usage = row.message?.usage;
        if (row.type !== 'assistant' || !usage) continue;
        const ts = timestamp(row.timestamp, timezone);
        for (let index = 0; index < windows.length; index++) {
          used[index] =
            record(
              stats[index]!,
              project,
              ts ?? Number.NaN,
              {
                input_tokens: usage.input_tokens,
                output_tokens: usage.output_tokens,
                cache_read_tokens: usage.cache_read_input_tokens,
                cache_write_tokens: usage.cache_creation_input_tokens,
              },
              undefined,
              windows[index]!,
              timezone,
            ) || used[index]!;
        }
      }
      for (let index = 0; index < used.length; index++) {
        if (used[index]) {
          const rowStats = stats[index]!;
          rowStats.files_with_usage = (rowStats.files_with_usage ?? 0) + 1;
          rowStats.sessions_with_usage = (rowStats.sessions_with_usage ?? 0) + 1;
        }
      }
    } catch (error) {
      stats.forEach((row) => row.errors!.push({ path: file.name, error: String(error) }));
    }
  }
}

function piUsage(entry: Record<string, any>): Record<string, any>[] {
  const kind = entry.type;
  const message = entry.message ?? {};
  const candidates: Record<string, any>[] = [];
  if (
    kind === 'message' &&
    ['assistant', 'toolResult', 'tool_result'].includes(message.role) &&
    message.usage
  ) {
    candidates.push(message.usage);
  }
  if (['usage', 'compaction', 'branch_summary'].includes(kind)) {
    const usage = entry.usage ?? entry.data?.usage;
    if (usage && typeof usage === 'object') candidates.push(usage);
  }
  return candidates;
}

async function collectPi(
  files: TokenLogFile[],
  windows: Window[],
  stats: MutableStats[],
  timezone: string,
  excludedPrefixes: readonly string[],
) {
  for (const file of files.filter((entry) => entry.name.endsWith('.jsonl'))) {
    try {
      const cwd = (await firstJsonLine(file, (row) => row.type === 'session' && Boolean(row.cwd)))
        ?.cwd;
      const project = cwd?.split(/[\\/]/).filter(Boolean).at(-1) || projectFromPath(file);
      if (!included(project, excludedPrefixes)) continue;
      const used = windows.map(() => false);
      for await (const row of fileJsonLines(file)) {
        const msg = row.message ?? {};
        const ts = timestamp(row.timestamp ?? msg.timestamp, timezone);
        for (const usage of piUsage(row)) {
          for (let index = 0; index < windows.length; index++) {
            used[index] =
              record(
                stats[index]!,
                project,
                ts ?? Number.NaN,
                {
                  input_tokens: usage.input,
                  output_tokens: usage.output,
                  cache_read_tokens: usage.cacheRead,
                  cache_write_tokens: usage.cacheWrite,
                },
                undefined,
                windows[index]!,
                timezone,
              ) || used[index]!;
          }
        }
      }
      for (let index = 0; index < used.length; index++) {
        if (used[index]) {
          const rowStats = stats[index]!;
          rowStats.files_with_usage = (rowStats.files_with_usage ?? 0) + 1;
          rowStats.sessions_with_usage = (rowStats.sessions_with_usage ?? 0) + 1;
        }
      }
    } catch (error) {
      stats.forEach((row) => row.errors!.push({ path: file.name, error: String(error) }));
    }
  }
}

function zstdFrames(bytes: Uint8Array): Uint8Array[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const frames: Uint8Array[] = [];
  let offset = 0;
  while (offset + 5 <= bytes.length) {
    const start = offset;
    if (view.getUint32(offset, true) !== 0xfd2fb528) break;
    offset += 4;
    const descriptor = bytes[offset++]!;
    const sizeFlag = descriptor >>> 6;
    const single = Boolean(descriptor & 32);
    const checksum = Boolean(descriptor & 4);
    const dictFlag = descriptor & 3;
    const headerBytes =
      (single ? 0 : 1) +
      (dictFlag === 3 ? 4 : dictFlag) +
      (sizeFlag === 0 ? (single ? 1 : 0) : 1 << sizeFlag);
    if (offset + headerBytes > bytes.length) break;
    offset += headerBytes;
    let last = false;
    while (!last) {
      if (offset + 3 > bytes.length) return frames;
      const block = bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16);
      offset += 3;
      last = Boolean(block & 1);
      const kind = (block >>> 1) & 3;
      if (kind === 3) throw new Error('Zstandard 日志包含非法压缩块。');
      offset += kind === 1 ? 1 : block >>> 3;
      if (offset > bytes.length) return frames;
    }
    if (checksum) offset += 4;
    if (offset > bytes.length) return frames;
    frames.push(bytes.subarray(start, offset));
  }
  return frames;
}

function applyDshDelta(
  stats: MutableStats,
  project: string,
  timestamp: number,
  buckets: Buckets,
  eventDelta: number,
  window: Window,
  timezone: string,
) {
  const parts = zonedParts(timestamp, timezone);
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = `${parts.hour}:00`;
  const amount = Object.values(buckets).reduce((sum, value) => sum + value, 0);
  stats.total_tokens = (stats.total_tokens ?? 0) + amount;
  stats.input_tokens = (stats.input_tokens ?? 0) + buckets.input_tokens;
  stats.output_tokens = (stats.output_tokens ?? 0) + buckets.output_tokens;
  stats.cache_read_tokens = (stats.cache_read_tokens ?? 0) + buckets.cache_read_tokens;
  stats.cache_write_tokens = (stats.cache_write_tokens ?? 0) + buckets.cache_write_tokens;
  stats.daily[day] = (stats.daily[day] ?? 0) + amount;
  stats.hourly[hour] = (stats.hourly[hour] ?? 0) + amount;
  stats.projects[project] = (stats.projects[project] ?? 0) + amount;
  stats.usage_events = (stats.usage_events ?? 0) + eventDelta;
}

function dshUsage(event: Record<string, any>): Record<string, any> | undefined {
  const data = event.data ?? {};
  if (event.type === 'assistant/message' && data.usage) return data.usage;
  if (!['assistant/message', 'assistant/attempt'].includes(event.type)) return undefined;
  const stream = data.stream ?? [];
  for (let index = stream.length - 1; index >= 0; index--) {
    const row = stream[index];
    if (row.type === 'chunk' && row.chunk?.type === 'usage') return row.chunk.usage;
  }
  return undefined;
}

async function collectDsh(
  files: TokenLogFile[],
  windows: Window[],
  stats: MutableStats[],
  timezone: string,
  excludedPrefixes: readonly string[],
) {
  const selected = new Map<string, { file: TokenLogFile; version: number }>();
  for (const file of files.filter((entry) => /^session\.v\d+\.jsonl\.zstd$/.test(entry.name))) {
    const relative =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const directory = relative.slice(0, relative.lastIndexOf('/'));
    const version = Number(file.name.match(/\.v(\d+)\./)?.[1] ?? 0);
    const old = selected.get(directory);
    if (!old || version > old.version) selected.set(directory, { file, version });
  }
  for (const { file } of selected.values()) {
    try {
      const allFrames = zstdFrames(new Uint8Array(await file.arrayBuffer()));
      if (!allFrames.length) throw new Error('未找到完整的 Zstandard 日志帧。');
      const headerRows = parseJsonLines(encoder.decode(decompress(allFrames[0]!)));
      const header = headerRows[0] ?? {};
      const project =
        header.cwd
          ?.replace(/[\\/]$/, '')
          .split(/[\\/]/)
          .at(-1) || projectFromPath(file);
      if (!included(project, excludedPrefixes)) continue;
      const events = allFrames.slice(1).flatMap((frame) =>
        parseJsonLines(encoder.decode(decompress(frame)))
          .map((row) => row.event ?? row)
          .filter((event) => event.type),
      );
      const inheritedCut = header.isSeeded
        ? Math.max(
            0,
            ...events
              .filter((event) => event.type === 'session/end-seed')
              .map((event) => Number(event.seq ?? 0)),
          )
        : 0;
      let last: { turn: unknown; step: unknown; buckets: Buckets; ts: number } | undefined;
      const used = windows.map(() => false);
      for (const event of events) {
        if (Number(event.seq ?? 0) <= inheritedCut) continue;
        if (event.type === 'llm/retry-started') {
          const { turn, step } = event.data ?? {};
          if (last && last.turn === turn && last.step === step) last = undefined;
          continue;
        }
        const usage = dshUsage(event);
        if (!usage) continue;
        const { turn, step } = event.data ?? {};
        const next: Buckets = {
          input_tokens: nonNegative(usage.inputTokens),
          output_tokens: nonNegative(usage.outputTokens),
          cache_read_tokens: nonNegative(usage.cacheReadTokens),
          cache_write_tokens: nonNegative(usage.cacheWriteTokens),
        };
        const prior = last && last.turn === turn && last.step === step ? last : undefined;
        const ts = Number(event.time);
        for (let index = 0; index < windows.length; index++) {
          const window = windows[index]!;
          const priorInWindow = Boolean(prior && prior.ts >= window.start && prior.ts < window.end);
          const inWindow = Number.isFinite(ts) && ts >= window.start && ts < window.end;
          if (priorInWindow && !inWindow) {
            const negative = Object.fromEntries(
              Object.entries(prior!.buckets).map(([key, value]) => [key, -value]),
            ) as Buckets;
            applyDshDelta(stats[index]!, project, prior!.ts, negative, -1, window, timezone);
          }
          if (inWindow) {
            const values = Object.fromEntries(
              Object.keys(next).map((key) => [
                key,
                next[key as keyof Buckets] -
                  (priorInWindow ? prior!.buckets[key as keyof Buckets] : 0),
              ]),
            ) as Buckets;
            applyDshDelta(
              stats[index]!,
              project,
              ts,
              values,
              priorInWindow ? 0 : 1,
              window,
              timezone,
            );
            used[index] = true;
          }
        }
        last = { turn, step, buckets: next, ts };
      }
      for (let index = 0; index < used.length; index++) {
        if (used[index]) {
          const rowStats = stats[index]!;
          rowStats.files_with_usage = (rowStats.files_with_usage ?? 0) + 1;
          rowStats.sessions_with_usage = (rowStats.sessions_with_usage ?? 0) + 1;
        }
      }
    } catch (error) {
      stats.forEach((row) => row.errors!.push({ path: file.name, error: String(error) }));
    }
  }
}

async function collectOpenCode(
  files: TokenLogFile[],
  windows: Window[],
  stats: MutableStats[],
  timezone: string,
  loadSql: TokenSqlLoader,
  excludedPrefixes: readonly string[],
) {
  const dbFiles = files.filter((entry) => entry.name.endsWith('.db'));
  if (!dbFiles.length) return;
  const SQL = await loadSql();
  const start = Math.min(...windows.map((window) => window.start));
  const end = Math.max(...windows.map((window) => window.end));
  const sessions = windows.map(() => new Set<string>());
  for (const file of dbFiles) {
    let db: TokenSqlDatabase | undefined;
    try {
      db = new SQL.Database(new Uint8Array(await file.arrayBuffer()));
      db.exec('PRAGMA query_only=ON');
      const tables = new Set(
        db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values.flat().map(String),
      );
      if (!tables.has('session') || !tables.has('message')) {
        stats.forEach((row) =>
          row.errors!.push({ path: file.name, warning: '缺少 session/message 表。' }),
        );
        continue;
      }
      const columns = new Set(
        db.exec('PRAGMA table_info(session)')[0]?.values.map((row) => String(row[1])),
      );
      const wanted = ['id', 'directory', 'parent_id'].filter((column) => columns.has(column));
      const sessionsById = new Map<string, Record<string, unknown>>();
      if (wanted.includes('id')) {
        const result = db.exec(`SELECT ${wanted.join(',')} FROM session`)[0];
        for (const values of result?.values ?? []) {
          sessionsById.set(
            String(values[wanted.indexOf('id')]),
            Object.fromEntries(wanted.map((key, index) => [key, values[index]])),
          );
        }
      }
      const statement = db.prepare(
        'SELECT session_id,time_created,data FROM message WHERE time_created>=? AND time_created<? ORDER BY time_created',
      );
      statement.bind([start, end]);
      while (statement.step()) {
        const row = statement.getAsObject() as {
          session_id: string;
          time_created: number;
          data: string;
        };
        let message: Record<string, any>;
        try {
          message = JSON.parse(row.data);
        } catch {
          continue;
        }
        const tokens = message.tokens ?? {};
        if (message.role !== 'assistant' || !tokens.total) continue;
        const session = sessionsById.get(row.session_id);
        const directory = typeof session?.directory === 'string' ? session.directory : '';
        const project = directory.split(/[\\/]/).filter(Boolean).at(-1) || projectFromPath(file);
        if (!included(project, excludedPrefixes)) continue;
        const timestampMs = Number(row.time_created);
        const cache = tokens.cache ?? {};
        for (let index = 0; index < windows.length; index++) {
          const window = windows[index]!;
          if (timestampMs < window.start || timestampMs >= window.end) continue;
          const used = record(
            stats[index]!,
            project,
            timestampMs,
            {
              input_tokens: tokens.input,
              output_tokens: nonNegative(tokens.output) + nonNegative(tokens.reasoning),
              cache_read_tokens: cache.read,
              cache_write_tokens: cache.write,
            },
            tokens.total,
            window,
            timezone,
          );
          if (used) sessions[index]!.add(`${file.name}:${row.session_id}`);
        }
      }
      statement.free();
    } catch (error) {
      stats.forEach((row) => row.errors!.push({ path: file.name, error: String(error) }));
    } finally {
      db?.close();
    }
  }
  for (let index = 0; index < windows.length; index++) {
    stats[index]!.sessions_with_usage = sessions[index]!.size;
    stats[index]!.files_with_usage = new Set(
      [...sessions[index]!].map((value) => value.split(':')[0]),
    ).size;
  }
}

function finishStats(stats: MutableStats): TokenSourceStats {
  if (stats.errors?.length && stats.status === 'available') stats.status = 'partial';
  if (stats.files_scanned === 0 && stats.status === 'available') stats.status = 'no-files-found';
  if (stats.files_scanned && stats.errors?.length === stats.files_scanned && !stats.usage_events)
    stats.status = 'unreadable';
  return stats;
}

function evidenceFor(
  sources: Partial<Record<TokenSourceName, MutableStats>>,
  window: Window,
  timezone: string,
  excludedPrefixes: readonly string[],
): TokenEvidence {
  return {
    period: {
      start: new Date(window.start).toISOString(),
      end_exclusive: new Date(window.end).toISOString(),
      timezone,
    },
    sources: Object.fromEntries(
      TOKEN_SOURCES.map((source) => [source, finishStats(sources[source]!)]),
    ) as TokenEvidence['sources'],
    filters: { excluded_project_prefixes: [...excludedPrefixes] },
  };
}

export async function scanTokenLogs(
  files: TokenFileSet,
  options: TokenScanOptions,
  loadSql: TokenSqlLoader,
): Promise<TokenScanResult> {
  const timezone = options.timezone;
  const excludedPrefixes = (options.excludedProjectPrefixes ?? DEFAULT_EXCLUDED_PROJECT_PREFIXES)
    .map((prefix) => prefix.trim())
    .filter(Boolean);
  try {
    dateFormatter(timezone);
  } catch {
    throw new Error(`无法识别时区：${timezone}`);
  }
  const currentWindow = makeWindow(options.start, options.end, timezone);
  const days = Math.round(
    (Date.parse(`${options.end}T00:00:00Z`) - Date.parse(`${options.start}T00:00:00Z`)) /
      86_400_000,
  );
  const previousWindow = makeWindow(shiftDate(options.start, -days), options.start, timezone);
  const windows = [currentWindow, previousWindow];
  const fileCounts: Record<TokenSourceName, number> = {
    Codex: (files.Codex ?? []).filter((file) => file.name.endsWith('.jsonl')).length,
    'Claude Code': (files['Claude Code'] ?? []).filter((file) => file.name.endsWith('.jsonl'))
      .length,
    OpenCode: (files.OpenCode ?? []).filter((file) => file.name.endsWith('.db')).length,
    'DeepSeek Harness': (files['DeepSeek Harness'] ?? []).filter((file) =>
      /^session\.v\d+\.jsonl\.zstd$/.test(file.name),
    ).length,
    Pi: (files.Pi ?? []).filter((file) => file.name.endsWith('.jsonl')).length,
  };
  const statSets = windows.map(
    () =>
      Object.fromEntries(
        TOKEN_SOURCES.map((source) => [source, blankStats(fileCounts[source])]),
      ) as Record<TokenSourceName, MutableStats>,
  );

  await collectCodex(
    files.Codex ?? [],
    windows,
    windows.map((_, index) => statSets[index]!.Codex),
    timezone,
    excludedPrefixes,
  );
  await collectClaude(
    files['Claude Code'] ?? [],
    windows,
    windows.map((_, index) => statSets[index]!['Claude Code']),
    timezone,
    excludedPrefixes,
  );
  await collectOpenCode(
    files.OpenCode ?? [],
    windows,
    windows.map((_, index) => statSets[index]!.OpenCode),
    timezone,
    loadSql,
    excludedPrefixes,
  );
  await collectDsh(
    files['DeepSeek Harness'] ?? [],
    windows,
    windows.map((_, index) => statSets[index]!['DeepSeek Harness']),
    timezone,
    excludedPrefixes,
  );
  await collectPi(
    files.Pi ?? [],
    windows,
    windows.map((_, index) => statSets[index]!.Pi),
    timezone,
    excludedPrefixes,
  );

  return {
    current: evidenceFor(statSets[0]!, currentWindow, timezone, excludedPrefixes),
    previous: evidenceFor(statSets[1]!, previousWindow, timezone, excludedPrefixes),
  };
}

export function sourceIsObserved(stats?: TokenSourceStats): boolean {
  return Boolean(
    stats &&
    ![
      'collector-failed',
      'no-files-found',
      'no-session-logs-found',
      'not-selected',
      'unreadable',
    ].includes(stats.status ?? ''),
  );
}

export function observedTotal(evidence?: TokenEvidence): number | undefined {
  if (!evidence) return undefined;
  return TOKEN_SOURCES.reduce((total, source) => {
    const stats = evidence.sources[source];
    return total + (sourceIsObserved(stats) ? nonNegative(stats?.total_tokens) : 0);
  }, 0);
}

export function getDailyTotals(evidence: TokenEvidence): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const source of TOKEN_SOURCES) {
    const stats = evidence.sources[source];
    if (!sourceIsObserved(stats)) continue;
    for (const [day, value] of Object.entries(stats?.daily ?? {}))
      totals[day] = (totals[day] ?? 0) + nonNegative(value);
  }
  return totals;
}

export function getHourlyTotals(evidence: TokenEvidence): Record<string, number> {
  const totals = Object.fromEntries(
    Array.from({ length: 24 }, (_, hour) => [`${String(hour).padStart(2, '0')}:00`, 0]),
  );
  for (const source of TOKEN_SOURCES) {
    const stats = evidence.sources[source];
    if (!sourceIsObserved(stats)) continue;
    for (const [hour, value] of Object.entries(stats?.hourly ?? {})) {
      totals[hour] = (totals[hour] ?? 0) + nonNegative(value);
    }
  }
  return totals;
}

export function getProjectTotals(evidence: TokenEvidence): Array<{ name: string; value: number }> {
  const totals: Record<string, number> = {};
  for (const source of TOKEN_SOURCES) {
    const stats = evidence.sources[source];
    if (!sourceIsObserved(stats)) continue;
    for (const [project, value] of Object.entries(stats?.projects ?? {}))
      totals[project] = (totals[project] ?? 0) + nonNegative(value);
  }
  return Object.entries(totals)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function formatPeriod(evidence?: TokenEvidence): string {
  if (!evidence?.period?.start || !evidence.period.end_exclusive) return '区间信息未提供';
  return `${evidence.period.start.slice(0, 10)} 至 ${evidence.period.end_exclusive.slice(0, 10)}（结束日期不包含）${evidence.period.timezone ? ` · ${evidence.period.timezone}` : ''}`;
}
