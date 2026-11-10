import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
export const runtimeVersion = '0.2.2-rc.1';

export async function plugins() {
  const dirs = await readdir(resolve(root, 'plugins'), { withFileTypes: true });
  const result = [];
  for (const dir of dirs
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const path = resolve(root, 'plugins', dir.name);
    const manifest = JSON.parse(await readFile(resolve(path, 'package.json'), 'utf8'));
    result.push({ id: dir.name, path, manifest });
  }
  return result;
}

export async function run(command, args, options = {}) {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit', ...options });
  await new Promise((accept, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) accept();
      else reject(new Error(`${command} failed (${signal ?? code})`));
    });
  });
}
