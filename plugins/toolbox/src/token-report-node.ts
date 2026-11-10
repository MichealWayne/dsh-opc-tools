import { readFile } from 'fs/promises';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import initSqlJs from 'sql.js';
import type { TokenSqlEngine, TokenSqlLoader } from './logic/token-report.js';

const require = createRequire(import.meta.url);
const wasmPath = join(dirname(require.resolve('sql.js')), 'sql-wasm.wasm');
let engine: Promise<TokenSqlEngine> | undefined;

export const loadTokenSql: TokenSqlLoader = () => {
  engine ??= readFile(wasmPath).then(async (wasmBinary) => {
    const exactBuffer = wasmBinary.buffer.slice(
      wasmBinary.byteOffset,
      wasmBinary.byteOffset + wasmBinary.byteLength,
    ) as ArrayBuffer;
    return (await initSqlJs({ wasmBinary: exactBuffer })) as unknown as TokenSqlEngine;
  });
  return engine!;
};
