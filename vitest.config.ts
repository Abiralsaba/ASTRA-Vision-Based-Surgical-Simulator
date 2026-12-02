import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@astra/vision-engine': path.resolve(import.meta.dirname, 'vision-engine/src/index.ts'),
      '@astra/simulation-engine': path.resolve(import.meta.dirname, 'simulation-engine/src/index.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 15000,
  },
});
