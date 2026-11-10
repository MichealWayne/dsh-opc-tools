import { mkdir, writeFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { root, pnpm, plugins, run, runtimeVersion } from './lib.mjs';

const require = createRequire(import.meta.url);
const [profile = 'web', ...flags] = process.argv.slice(2);
const appArgs = flags.filter((flag) => !['--inspect', '--dump-config'].includes(flag));
if (!['web', 'headless'].includes(profile) || (profile === 'web' && appArgs.length > 0)) {
  throw new Error(
    'Usage: node scripts/dev.mjs web|headless [--inspect] [--dump-config] [headless arguments]',
  );
}
const dsh = require('@deepseek-ai/dsh/package.json');
if (dsh.version !== runtimeVersion)
  throw new Error(`Expected dsh ${runtimeVersion}; run pnpm install.`);
const bin = resolve(require.resolve('@deepseek-ai/dsh/package.json'), '..', 'lib/bin.js');
const selected = process.env.DSH_DEV_PLUGINS?.split(',')
  .map((id) => id.trim())
  .filter(Boolean);
const all = await plugins();
if (selected?.some((id) => !all.some((p) => p.id === id)))
  throw new Error('Unknown DSH_DEV_PLUGINS entry.');
const active = selected ? all.filter((p) => selected.includes(p.id)) : all;
const devRoot = resolve(root, '.dev', profile);
const patch = resolve(devRoot, 'plugins.patch.yml');
await mkdir(devRoot, { recursive: true });
// JSON is valid YAML. Absolute module paths avoid profile-relative resolution.
await writeFile(
  patch,
  JSON.stringify(
    [
      {
        insert: active.map((p) => ({
          id: `dev-${p.id}`,
          name: resolve(p.path, 'dist/index.js'),
        })),
      },
    ],
    null,
    2,
  ),
);
const env = { ...process.env, DSH_HOME: resolve(devRoot, 'home') };
const args = [
  ...(flags.includes('--inspect') ? ['--inspect=127.0.0.1:9230'] : []),
  '--enable-source-maps',
  bin,
  profile,
  '--patch',
  patch,
  ...(flags.includes('--dump-config')
    ? ['--dump-config']
    : profile === 'web'
      ? ['--host', '127.0.0.1', '--port', process.env.DSH_DEV_PORT ?? '3081', '--no-open']
      : appArgs.length
        ? appArgs
        : ['--help']),
];

await run(pnpm, ['build']);
if (flags.includes('--dump-config') || profile === 'headless') {
  await run(process.execPath, args, { env });
} else {
  let child;
  let stopping = false;
  let restarting = false;
  let dirty = false;
  let timer;
  let polling = false;
  let pollTimer;
  async function snapshot(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    const snapshots = await Promise.all(
      entries
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(async (entry) => {
          if (
            ['dist', 'node_modules', 'tests'].includes(entry.name) ||
            entry.name.endsWith('.tsbuildinfo')
          )
            return [];
          const file = resolve(dir, entry.name);
          if (entry.isDirectory()) return snapshot(file);
          if (entry.isFile()) {
            const info = await stat(file);
            return [`${file}:${info.mtimeMs}:${info.size}`];
          }
          return [];
        }),
    );
    return snapshots.flat();
  }
  async function sourceState() {
    return JSON.stringify(await Promise.all(active.map((plugin) => snapshot(plugin.path))));
  }
  let previous = await sourceState();
  function start() {
    child = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
    child.once('error', (error) => {
      console.error(error);
      void shutdown(1);
    });
    child.once('exit', (code) => {
      if (!restarting && !stopping) void shutdown(code ?? 0);
    });
  }
  async function stopChild() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const target = child;
    await new Promise((accept) => {
      const force = setTimeout(() => target.kill('SIGKILL'), 5000);
      target.once('exit', () => {
        clearTimeout(force);
        accept();
      });
      target.kill('SIGTERM');
    });
  }
  async function shutdown(code) {
    if (stopping) return;
    stopping = true;
    clearTimeout(timer);
    clearInterval(pollTimer);
    await stopChild();
    process.exitCode = code;
  }
  async function rebuild() {
    if (restarting || stopping) return;
    restarting = true;
    do {
      dirty = false;
      try {
        await run(pnpm, ['build']);
        if (stopping) break;
        await stopChild();
        start();
        console.log('[dev] Rebuilt plugins and restarted dsh. Refresh the workbench page.');
      } catch (error) {
        console.error(`[dev] ${error.message}; fix the source and save again.`);
      }
    } while (dirty && !stopping);
    restarting = false;
  }
  // Poll only source directories: works in restricted hosts and avoids watching dependency trees.
  pollTimer = setInterval(async () => {
    if (polling || stopping) return;
    polling = true;
    try {
      const current = await sourceState();
      if (current !== previous) {
        previous = current;
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(() => void rebuild(), 250);
      }
    } catch (error) {
      console.error(`[dev] Source scan: ${error.message}`);
    } finally {
      polling = false;
    }
  }, 750);
  process.once('SIGINT', () => void shutdown(0));
  process.once('SIGTERM', () => void shutdown(0));
  console.log(`[dev] Profile ${profile}; isolated data: ${devRoot}`);
  if (profile === 'web')
    console.log(
      `[dev] Toolbox: http://127.0.0.1:${process.env.DSH_DEV_PORT ?? '3081'}/plugins/toolbox/`,
    );
  start();
}
