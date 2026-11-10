import { createRequire } from 'node:module';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, runtimeVersion, plugins } from './lib.mjs';

const require = createRequire(import.meta.url);
let failed = false;
console.log(`Node ${process.version}`);
const [major, minor, patch] = process.versions.node.split('.').map(Number);
if (!((major === 22 && (minor > 22 || (minor === 22 && patch >= 1))) || major >= 24)) {
  console.error('Use Node 22.22.1+ (22.x), or Node 24+.');
  failed = true;
}
try {
  const manifest = require('@deepseek-ai/dsh/package.json');
  if (manifest.version !== runtimeVersion)
    throw new Error(`Expected dsh ${runtimeVersion}, got ${manifest.version}`);
  console.log(`dsh ${manifest.version}`);
} catch (error) {
  console.error(`${error.message}\nRun pnpm install first.`);
  failed = true;
}
for (const plugin of await plugins())
  console.log(`${plugin.manifest.name} ${plugin.manifest.version}`);
try {
  await access(resolve(root, 'pnpm-lock.yaml'));
  console.log('Lockfile present.');
} catch {
  console.warn('Lockfile missing: dependency installation is not yet reproducible.');
  failed = true;
}
process.exitCode = failed ? 1 : 0;
