import { root, plugins, pnpm, run } from './lib.mjs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const id = process.argv[2];
const all = await plugins();
const chosen = id ? all.filter((p) => p.id === id) : all;
if (!chosen.length) throw new Error('Unknown plugin.');
const issues = [];
for (const { manifest: pkg, path } of chosen) {
  if (pkg.name.startsWith('@dsh-local/'))
    issues.push(`${pkg.name}: replace the placeholder npm scope.`);
  if (!pkg.license || pkg.license === 'UNLICENSED')
    issues.push(`${pkg.name}: decide the distribution license.`);
  if (!pkg.repository?.url) issues.push(`${pkg.name}: set the repository URL and directory.`);
  const patch = await readFile(resolve(path, 'cordis.patch.yml'), 'utf8');
  if (!patch.includes(`'${pkg.name}'`))
    issues.push(`${pkg.name}: bundle patch must reference its current package name.`);
}
if (issues.length) {
  console.error(issues.join('\n'));
  process.exitCode = 1;
} else {
  await run(pnpm, ['check'], { cwd: root });
  console.log(
    'Local release checks passed. Review the packed files and npm account before publishing.',
  );
}
