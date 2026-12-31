// Opens tools/shoot-weapons.html in the installed Edge and saves public/weapons/*.webp.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 4190, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text().slice(0, 600)); });
  await page.goto('http://localhost:4190/tools/shoot-weapons.html');
  await page.waitForFunction(() => window.pictures, null, { timeout: 40_000 });
  mkdirSync('public/weapons', { recursive: true });
  for (const [id, data] of Object.entries(await page.evaluate(() => window.pictures))) writeFileSync(`public/weapons/${id}.webp`, Buffer.from(data.split(',')[1], 'base64'));
} finally {
  await browser.close();
  await server.close();
}
