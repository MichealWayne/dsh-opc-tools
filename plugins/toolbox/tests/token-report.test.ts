import { describe, expect, it } from 'vitest';
import { scanTokenLogs, type TokenLogFile } from '../src/logic/token-report.js';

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

describe('token log parsing', () => {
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
          info: { total_token_usage: { input_tokens: 100, output_tokens: 10 } },
        },
      },
      {
        type: 'event_msg',
        timestamp: '2025-01-07T10:00:00Z',
        payload: {
          type: 'token_count',
          info: { total_token_usage: { input_tokens: 120, output_tokens: 15 } },
        },
      },
    ]);

    const result = await scanTokenLogs({ Codex: [file] }, options, unexpectedSqlLoad);

    expect(result.current.sources.Codex).toMatchObject({
      total_tokens: 135,
      input_tokens: 120,
      output_tokens: 15,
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
