import { rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { root } from './lib.mjs';

const cwd = process.cwd();
if (dirname(cwd) !== resolve(root, 'plugins')) {
  throw new Error('Run plugin builds from a direct plugins/<id> directory.');
}
await rm(resolve(cwd, 'dist'), { recursive: true, force: true });
