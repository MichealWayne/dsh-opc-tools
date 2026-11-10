import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['plugins/*/tests/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
  },
});
