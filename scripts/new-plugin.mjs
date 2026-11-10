import { cp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root } from './lib.mjs';

const [id] = process.argv.slice(2);
if (!id || id === 'toolbox' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) {
  throw new Error('Usage: pnpm plugin:new <lowercase-kebab-name>');
}
const target = resolve(root, 'plugins', id);
await mkdir(target); // Refuse to overwrite an existing plugin.
await cp(resolve(root, 'plugins/toolbox'), target, {
  recursive: true,
  filter: (source) =>
    !source.split(/[/\\]/).some((part) => ['node_modules', 'dist'].includes(part)),
});
async function replace(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = resolve(dir, entry.name);
    if (entry.isDirectory()) await replace(file);
    else {
      const contents = await readFile(file, 'utf8');
      await writeFile(
        file,
        contents
          .replaceAll('toolbox_format_json', `${id.replaceAll('-', '_')}_format_json`)
          .replaceAll('@dsh-local/dsh-opc-tools', `@dsh-local/dsh-plugin-${id}`)
          .replaceAll('dsh-local-dsh-opc-tools', `dsh-local-dsh-plugin-${id}`)
          .replaceAll('local-opc-tools', `local-${id}`)
          .replaceAll('toolbox', id),
      );
    }
  }
}
await replace(target);
console.log(
  `Created plugins/${id}. Edit its example behavior and README, then run pnpm install and pnpm check.`,
);
