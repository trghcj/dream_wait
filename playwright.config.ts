import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 2,                       // each page runs a 3D scene
  timeout: 45_000,
  use: {
    baseURL: 'http://localhost:4173',
  },
  // Edge by default; `npx playwright install firefox webkit` first, then `npm run e2e:all` runs all three
  projects: [
    { name: 'edge', use: { channel: 'msedge', launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
});
