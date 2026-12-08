import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

const packageName = '@dsh-local/dsh-opc-tools';

export default defineConfig({
  plugins: [
    {
      name: 'dsh-client-factory',
      async writeBundle() {
        const entry = new URL('./dist/client.js', import.meta.url);
        const code = await readFile(entry, 'utf8');
        await writeFile(
          entry,
          `window.__ModuleLoader__.load({
        id: ${JSON.stringify(packageName)},
        factory: (require) => {
          const module = { exports: {} };
          const exports = module.exports;
          ${code}
          return module.exports;
        }
      });\n`,
        );
      },
    },
  ],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  esbuild: { jsx: 'automatic' },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('./src/client/index.tsx', import.meta.url)),
      formats: ['cjs'],
      fileName: () => 'client.js',
    },
    rollupOptions: {
      external: [
        'react',
        'react/jsx-runtime',
        'react-dom',
        '@deepseek-ai/dsh-client-ui-primitives',
      ],
    },
  },
});
