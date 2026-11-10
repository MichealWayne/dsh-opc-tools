import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { root, pnpm, plugins, run } from './lib.mjs';

const ids = process.argv.slice(2);
const all = await plugins();
if (ids.some((id) => !all.some((p) => p.id === id))) throw new Error('Unknown plugin id.');
const chosen = ids.length ? all.filter((p) => ids.includes(p.id)) : all;
// Keep previous archives available even if the package version has not changed.
const target = resolve(
  root,
  'artifacts',
  `${new Date().toISOString().replaceAll(/[:.]/g, '-')}-${process.pid}`,
);
await mkdir(target, { recursive: true });
for (const plugin of chosen) {
  await run(pnpm, ['pack', '--pack-destination', target], { cwd: plugin.path });
  const archive = `${plugin.manifest.name.replace(/^@/, '').replace('/', '-')}-${plugin.manifest.version}.tgz`;
  const checksum = createHash('sha256')
    .update(await readFile(resolve(target, archive)))
    .digest('hex');
  await writeFile(resolve(target, `${archive}.sha256`), `${checksum}  ${archive}\n`);
}
console.log(`Packages: ${target}`);
