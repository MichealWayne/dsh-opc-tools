import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const packageName = '@dsh-local/dsh-opc-tools';

export default defineConfig({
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
      external: ['react', 'react/jsx-runtime'],
      output: {
        banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(packageName)}, factory: (require) => { const module = { exports: {} }; const exports = module.exports;`,
        footer: 'return module.exports; } });',
      },
    },
  },
});
