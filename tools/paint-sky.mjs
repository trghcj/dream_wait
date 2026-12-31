// Opens tools/paint-sky.html in the installed Edge and saves the picture it paints. Takes a few minutes.
// For a quick draft: node tools/paint-sky.mjs 1024 draft.webp
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [width = '4096', file = 'public/panorama.webp'] = process.argv.slice(2);
const server = await createServer({ server: { port: 4190, strictPort: true } });
await server.listen();
// through OpenGL: Direct3D takes minutes to prepare this much shader code
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=gl', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  await page.goto(`http://localhost:4190/tools/paint-sky.html?width=${width}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.picture, null, { timeout: 900_000 });
  const data = await page.evaluate(() => window.picture);
  if (!data.startsWith('data:image/webp')) throw new Error('this browser cannot write WebP');
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
} finally {
  await browser.close();
  await server.close();
}
