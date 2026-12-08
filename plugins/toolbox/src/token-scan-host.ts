import { readdir, readFile } from 'fs/promises';
import { createReadStream } from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import type {
  TokenFileSet,
  TokenLogFile,
  TokenScanOptions,
  TokenScanResult,
  TokenSourceName,
} from './logic/token-report.js';
import { scanTokenLogs } from './logic/token-report.js';
import { loadTokenSql } from './token-report-node.js';

type SourcePath = {
  source: TokenSourceName;
  directory: string;
  display: string;
  extension: RegExp;
  descend?: true | readonly RegExp[];
};

class HostTokenFile implements TokenLogFile {
  readonly name: string;
  readonly webkitRelativePath: string;

  constructor(
    private readonly absolutePath: string,
    relativePath: string,
  ) {
    this.name = path.basename(absolutePath);
    this.webkitRelativePath = relativePath.split(path.sep).join('/');
  }

  stream(): ReadableStream<Uint8Array> {
    return Readable.toWeb(createReadStream(this.absolutePath)) as ReadableStream<Uint8Array>;
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    const bytes = await readFile(this.absolutePath);
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  }
}

function sourcePaths(): SourcePath[] {
  const home = os.homedir();
  const piDirectory = process.env.PI_CODING_AGENT_SESSION_DIR;
  return [
    {
      source: 'Codex',
      directory: path.join(home, '.codex', 'sessions'),
      display: '~/.codex/sessions',
      extension: /\.jsonl$/i,
      descend: true,
    },
    {
      source: 'Codex',
      directory: path.join(home, '.codex', 'archived_sessions'),
      display: '~/.codex/archived_sessions',
      extension: /\.jsonl$/i,
      descend: true,
    },
    {
      source: 'Claude Code',
      directory: path.join(home, '.claude', 'projects'),
      display: '~/.claude/projects',
      extension: /\.jsonl$/i,
      descend: true,
    },
    {
      source: 'OpenCode',
      directory: path.join(home, '.local', 'share', 'opencode'),
      display: '~/.local/share/opencode',
      extension: /\.db$/i,
    },
    {
      source: 'DeepSeek Harness',
      directory: path.join(home, '.dsh', 'sessions'),
      display: '~/.dsh/sessions',
      extension: /^session\.v\d+\.jsonl\.zstd$/i,
      descend: true,
    },
    {
      source: 'Pi',
      directory: path.resolve(piDirectory || path.join(home, '.pi', 'agent', 'sessions')),
      display: piDirectory ? 'PI_CODING_AGENT_SESSION_DIR' : '~/.pi/agent/sessions',
      extension: /\.jsonl$/i,
      descend: true,
    },
    {
      source: 'Antigravity',
      directory: home,
      display: '~/.gemini/{antigravity,antigravity-cli,antigravity-ide}/brain',
      extension: /^transcript\.jsonl$/,
      descend: [
        /^\.gemini$/,
        /^antigravity(?:-cli|-ide)?$/,
        /^brain$/,
        /./,
        /^\.system_generated$/,
        /^logs$/,
      ],
    },
  ];
}

async function collectPath(
  sourcePath: SourcePath,
  files: TokenFileSet,
): Promise<string | undefined> {
  const sourceFiles = (files[sourcePath.source] ??= []);
  const pending = [{ directory: sourcePath.directory, depth: 0 }];
  let discoveryError: string | undefined;
  while (pending.length) {
    const { directory, depth } = pending.pop()!;
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (cause) {
      const error = cause as NodeJS.ErrnoException;
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR')
        discoveryError ??= error.code ?? '无法读取目录';
      continue;
    }

    const descend = sourcePath.descend;
    const nextDirectory = descend === true ? undefined : descend?.[depth];
    for (const entry of entries) {
      if (entry.isDirectory() && (descend === true || nextDirectory?.test(entry.name))) {
        pending.push({ directory: path.join(directory, entry.name), depth: depth + 1 });
      } else if (!nextDirectory && entry.isFile() && sourcePath.extension.test(entry.name)) {
        const absolutePath = path.join(directory, entry.name);
        const relativePath = path.relative(sourcePath.directory, absolutePath);
        sourceFiles.push(new HostTokenFile(absolutePath, relativePath));
      }
    }
  }
  return discoveryError;
}

function addDiscoveryDiagnostics(
  result: TokenScanResult,
  paths: SourcePath[],
  diagnostics: Array<{ source: TokenSourceName; path: string; error: string }>,
) {
  for (const evidence of [result.current, result.previous]) {
    for (const { source, path: displayPath, error } of diagnostics) {
      const stats = evidence.sources[source];
      if (!stats) continue;
      stats.errors = [...(stats.errors ?? []), { path: displayPath, warning: error }];
      if (stats.status === 'available') stats.status = 'partial';
      else if (stats.status === 'not-selected') stats.status = 'unreadable';
    }
    for (const sourcePath of paths) {
      const stats = evidence.sources[sourcePath.source];
      if (!stats || stats.status !== 'not-selected') continue;
      stats.status = 'no-files-found';
      stats.errors = [
        ...(stats.errors ?? []),
        { path: sourcePath.display, warning: '未找到该日志目录或匹配文件。' },
      ];
    }
  }
}

export async function scanHostTokenLogs(options: TokenScanOptions): Promise<TokenScanResult> {
  const files: TokenFileSet = {};
  const paths = sourcePaths();
  const diagnostics: Array<{ source: TokenSourceName; path: string; error: string }> = [];
  for (const sourcePath of paths) {
    const error = await collectPath(sourcePath, files);
    if (error) {
      diagnostics.push({
        source: sourcePath.source,
        path: sourcePath.display,
        error,
      });
    }
  }
  const result = await scanTokenLogs(files, options, loadTokenSql);
  addDiscoveryDiagnostics(result, paths, diagnostics);
  return result;
}

export function isTokenScanOptions(value: unknown): value is TokenScanOptions {
  if (!value || typeof value !== 'object') return false;
  const options = value as Record<string, unknown>;
  const prefixes = options.excludedProjectPrefixes;
  return (
    typeof options.start === 'string' &&
    typeof options.end === 'string' &&
    typeof options.timezone === 'string' &&
    options.start.length <= 10 &&
    options.end.length <= 10 &&
    options.timezone.length <= 100 &&
    (prefixes === undefined ||
      (Array.isArray(prefixes) &&
        prefixes.length <= 20 &&
        prefixes.every((prefix) => typeof prefix === 'string' && prefix.length <= 100)))
  );
}
