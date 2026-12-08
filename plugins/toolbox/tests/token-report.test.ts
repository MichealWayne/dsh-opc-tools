import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import {
  getDailyTotals,
  getHourlyTotals,
  observedTotal,
  scanTokenLogs,
  sourceIsObserved,
  type TokenLogFile,
} from '../src/logic/token-report.js';
import { scanHostTokenLogs } from '../src/token-scan-host.js';
import { tokenReportCsv, tokenReportJson } from '../src/logic/token-report-export.js';

function jsonlFile(name: string, rows: unknown[]): TokenLogFile {
  const bytes = new TextEncoder().encode(rows.map((row) => JSON.stringify(row)).join('\n'));
  return {
    name,
    stream: () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
    arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer,
  };
}

const options = {
  start: '2025-01-06',
  end: '2025-01-08',
  timezone: 'UTC',
};
const unexpectedSqlLoad = async () => {
  throw new Error('OpenCode SQL loader should not be called');
};

it('discovers Antigravity App, CLI and IDE transcripts only at their fixed Host paths', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'toolbox-token-scan-'));
  const homedir = vi.spyOn(os, 'homedir').mockReturnValue(home);
  vi.stubEnv('PI_CODING_AGENT_SESSION_DIR', undefined);
  const log = JSON.stringify({
    type: 'PLANNER_RESPONSE',
    created_at: '2025-01-06T12:00:00Z',
    input_tokens: 7,
  });
  try {
    for (const client of ['antigravity', 'antigravity-cli', 'antigravity-ide']) {
      const session = path.join(home, '.gemini', client, 'brain', 'session-1');
      const logs = path.join(session, '.system_generated', 'logs');
      await mkdir(logs, { recursive: true });
      await writeFile(path.join(logs, 'transcript.jsonl'), log);
      await writeFile(path.join(logs, 'transcript_full.jsonl'), log);
      await writeFile(path.join(session, 'transcript.jsonl'), log);
      await symlink(session, path.join(session, '..', 'linked-session'), 'junction');
    }

    const result = await scanHostTokenLogs(options);
    expect(result.current.sources.Antigravity).toMatchObject({
      status: 'available',
      total_tokens: 21,
      usage_events: 3,
      sessions_with_usage: 3,
      files_scanned: 3,
    });
    expect(result.previous.sources.Antigravity).toMatchObject({
      status: 'available',
      total_tokens: 0,
    });
  } finally {
    homedir.mockRestore();
    vi.unstubAllEnvs();
    await rm(home, { recursive: true, force: true });
  }
});

describe('token log parsing', () => {
  it('attributes a DSH final usage record to its model and day across midnight', async () => {
    const events = [
      {
        type: 'assistant/attempt',
        seq: 1,
        time: Date.parse('2025-01-06T23:59:55Z'),
        data: {
          turn: 1,
          step: 1,
          stream: [
            {
              type: 'chunk',
              chunk: {
                type: 'usage',
                usage: { inputTokens: 90, outputTokens: 10 },
              },
            },
          ],
        },
      },
      {
        type: 'assistant/message',
        seq: 2,
        time: Date.parse('2025-01-07T00:00:15Z'),
        data: {
          turn: 1,
          step: 1,
          usage: { inputTokens: 95, outputTokens: 10 },
          message: { source: { model: 'dsh-example' } },
        },
      },
    ];
    const bytes = Buffer.concat([
      zstdCompressSync(JSON.stringify({ cwd: '/work/sample' })),
      zstdCompressSync(events.map((event) => JSON.stringify(event)).join('\n')),
    ]);
    const file = {
      ...jsonlFile('session.v1.jsonl.zstd', []),
      arrayBuffer: async () => Uint8Array.from(bytes).buffer,
    };
    const { current } = await scanTokenLogs(
      { 'DeepSeek Harness': [file] },
      options,
      unexpectedSqlLoad,
    );
    const stats = current.sources['DeepSeek Harness'];
    expect(stats).toMatchObject({
      total_tokens: 105,
      usage_events: 1,
      breakdown: {
        period: {
          models: [['dsh-example', 105]],
          sessions: [{ number: 1, project: 'sample', tokens: 105 }],
        },
      },
    });
    expect(stats?.daily?.['2025-01-06']).toBe(0);
    expect(stats?.daily?.['2025-01-07']).toBe(105);
    expect(stats?.breakdown?.days['2025-01-07']?.models).toEqual([['dsh-example', 105]]);
  });

  it('exports two periods and coverage without exposing raw diagnostics', async () => {
    const file = jsonlFile('transcript.jsonl', [
      { type: 'PLANNER_RESPONSE', created_at: '2025-01-06T10:00:00Z', input_tokens: 7 },
      { type: 'PLANNER_RESPONSE', created_at: '2025-01-05T10:00:00Z', input_tokens: 2 },
    ]);
    const result = await scanTokenLogs(
      { Antigravity: [file], OpenCode: [jsonlFile('sample.db', [])] },
      options,
      unexpectedSqlLoad,
    );
    result.current.sources.OpenCode?.errors?.push({
      path: '/private/session.log',
      error: 'raw error',
    });
    const json = tokenReportJson(result.current, result.previous);
    const report = JSON.parse(json);
    expect(
      report.current.sources.find((source: { source: string }) => source.source === 'OpenCode'),
    ).toEqual({
      source: 'OpenCode',
      status: 'collector-failed',
      observed: false,
      files_scanned: 1,
      error_count: 2,
    });
    expect(
      report.previous.sources.find((source: { source: string }) => source.source === 'Antigravity')
        .tokens.total,
    ).toBe(2);
    expect(json).not.toMatch(/private|raw error/);
    const csv = tokenReportCsv(result.current, result.previous);
    expect(csv).toContain('"2025-01-06","Antigravity","available","true","7"');
    expect(csv).toContain('"2025-01-05","Antigravity","available","true","2"');
    expect(csv).toContain('"OpenCode","collector-failed","false",""');
  });

  it('aggregates Antigravity transcript usage once per model step and respects period boundaries', async () => {
    const modelStep = {
      type: 'PLANNER_RESPONSE',
      model: 'gemini-example',
      input_tokens: 12,
      output_tokens: 3,
      cache_read_tokens: 40,
      thinking: 'private',
    };
    const file = jsonlFile('transcript.jsonl', [
      { ...modelStep, created_at: '2025-01-05T15:59:59Z' },
      { ...modelStep, created_at: '2025-01-05T16:00:00Z', cache_write_tokens: 5 },
      { ...modelStep, created_at: '2025-01-07T16:00:00Z' },
      { ...modelStep, type: 'USER_INPUT', created_at: '2025-01-06T04:00:00Z' },
      { ...modelStep, created_at: 'invalid' },
    ]);
    const result = await scanTokenLogs(
      { Antigravity: [file, jsonlFile('transcript_full.jsonl', [modelStep])] },
      { ...options, timezone: 'Asia/Shanghai' },
      unexpectedSqlLoad,
    );

    expect(result.current.sources.Antigravity).toMatchObject({
      status: 'available',
      files_scanned: 1,
      sessions_with_usage: 1,
      usage_events: 1,
      total_tokens: 60,
      input_tokens: 12,
      output_tokens: 3,
      cache_read_tokens: 40,
      cache_write_tokens: 5,
      projects: { unknown: 60 },
    });
    expect(result.previous.sources.Antigravity).toMatchObject({
      total_tokens: 55,
      usage_events: 1,
    });
    expect(observedTotal(result.current)).toBe(60);
    expect(getDailyTotals(result.current)).toEqual({ '2025-01-06': 60 });
    expect(getHourlyTotals(result.current)['00:00']).toBe(60);
    expect(result.current.sources.Antigravity?.breakdown).toEqual({
      period: {
        models: [['gemini-example', 60]],
        projects: [['unknown', 60]],
        sessions: [{ number: 1, project: 'unknown', tokens: 60 }],
      },
      days: {
        '2025-01-06': {
          models: [['gemini-example', 60]],
          projects: [['unknown', 60]],
          sessions: [{ number: 1, project: 'unknown', tokens: 60 }],
        },
      },
    });
    expect(JSON.stringify(result)).not.toContain('private');
  });

  it('reports Antigravity transcripts without usage metadata as unobserved', async () => {
    const file = jsonlFile('transcript.jsonl', [
      { type: 'PLANNER_RESPONSE', created_at: '2025-01-06T12:00:00Z', model: 'gemini' },
    ]);
    const unreadable = {
      ...file,
      stream() {
        throw new Error('Transcript is unreadable');
      },
    };
    const result = await scanTokenLogs(
      { Antigravity: [file, unreadable] },
      options,
      unexpectedSqlLoad,
    );

    expect(result.current.sources.Antigravity).toMatchObject({
      status: 'no-usage-data',
      files_scanned: 2,
      errors: [{ path: 'transcript.jsonl' }],
    });
    expect(sourceIsObserved(result.current.sources.Antigravity)).toBe(false);
  });

  it('parses Claude usage, skips malformed rows, and treats the end date as exclusive', async () => {
    const file = jsonlFile('session.jsonl', [
      { cwd: '/work/sample-app', type: 'user' },
      {
        type: 'assistant',
        timestamp: '2025-01-05T12:00:00Z',
        message: { usage: { input_tokens: 1, output_tokens: 1 } },
      },
      {
        type: 'assistant',
        timestamp: '2025-01-06T00:00:00Z',
        message: {
          usage: {
            input_tokens: 3,
            output_tokens: 2,
            cache_read_input_tokens: 4,
            cache_creation_input_tokens: 1,
          },
        },
      },
      { malformed: true },
      {
        type: 'assistant',
        timestamp: '2025-01-08T00:00:00Z',
        message: { usage: { input_tokens: 100, output_tokens: 100 } },
      },
    ]);
    const text = await file.arrayBuffer();
    const withMalformedLine: TokenLogFile = {
      ...file,
      stream: () => {
        const bytes = new TextEncoder().encode(
          `${new TextDecoder().decode(text).replace('{"malformed":true}', '{invalid json')}\n`,
        );
        return new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(bytes);
            controller.close();
          },
        });
      },
    };

    const result = await scanTokenLogs(
      { 'Claude Code': [withMalformedLine] },
      options,
      unexpectedSqlLoad,
    );

    expect(result.current.sources['Claude Code']).toMatchObject({
      total_tokens: 10,
      input_tokens: 3,
      output_tokens: 2,
      cache_read_tokens: 4,
      cache_write_tokens: 1,
      usage_events: 1,
      projects: { 'sample-app': 10 },
      status: 'available',
    });
    expect(result.previous.sources['Claude Code']).toMatchObject({
      total_tokens: 2,
      usage_events: 1,
    });
  });

  it('turns Codex cumulative token snapshots into per-event deltas', async () => {
    const file = jsonlFile('session.jsonl', [
      { type: 'session_meta', payload: { id: 'session-1', cwd: '/work/codex-app' } },
      {
        type: 'event_msg',
        timestamp: '2025-01-06T10:00:00Z',
        payload: {
          type: 'token_count',
          info: {
            total_token_usage: { input_tokens: 100, cached_input_tokens: 70, output_tokens: 10 },
          },
        },
      },
      {
        type: 'event_msg',
        timestamp: '2025-01-07T10:00:00Z',
        payload: {
          type: 'token_count',
          info: {
            total_token_usage: { input_tokens: 120, cached_input_tokens: 85, output_tokens: 15 },
          },
        },
      },
    ]);

    const result = await scanTokenLogs({ Codex: [file] }, options, unexpectedSqlLoad);

    expect(result.current.sources.Codex).toMatchObject({
      total_tokens: 135,
      input_tokens: 35,
      output_tokens: 15,
      cache_read_tokens: 85,
      usage_events: 2,
      projects: { 'codex-app': 135 },
    });
  });

  it('parses Pi usage buckets and applies excluded project prefixes', async () => {
    const included = jsonlFile('included.jsonl', [
      { type: 'session', cwd: '/work/pi-app' },
      {
        type: 'message',
        timestamp: '2025-01-06T12:00:00Z',
        message: {
          role: 'assistant',
          usage: { input: 7, output: 3, cacheRead: 2, cacheWrite: 1 },
        },
      },
    ]);
    const excluded = jsonlFile('excluded.jsonl', [
      { type: 'session', cwd: '/work/test-sandbox' },
      {
        type: 'message',
        timestamp: '2025-01-06T12:00:00Z',
        message: { role: 'assistant', usage: { input: 100, output: 100 } },
      },
    ]);

    const result = await scanTokenLogs({ Pi: [included, excluded] }, options, unexpectedSqlLoad);

    expect(result.current.sources.Pi).toMatchObject({
      total_tokens: 13,
      input_tokens: 7,
      output_tokens: 3,
      cache_read_tokens: 2,
      cache_write_tokens: 1,
      usage_events: 1,
      files_scanned: 2,
      files_with_usage: 1,
      projects: { 'pi-app': 13 },
    });
    expect(result.current.filters?.excluded_project_prefixes).toEqual(['test-']);
  });
});
