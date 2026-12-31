import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',                       // the desktop app opens the build from a folder
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
});
