// Records one turn of the loop: node tools/record.mjs [weapon] [file]. Without them, the Warden into public/dreams-wait.mp4.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [weapon = 'warden', file = 'public/dreams-wait.mp4'] = process.argv.slice(2);
const server = await createServer({ server: { port: 4191, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => console.error(String(e)));
  await page.goto('http://localhost:4191/?beat=8');
  await page.locator('html[data-ready]').waitFor();
  await page.addStyleTag({ content: 'html, body { background: none !important } body > *:not(header) { display: none !important }' });
  const title = `data:image/png;base64,${(await page.screenshot({ omitBackground: true })).toString('base64')}`;
  await page.goto('http://localhost:4191/tools/record.html');
  await page.waitForFunction(() => window.record);
  const data = Buffer.from(await page.evaluate(([w, t]) => window.record(w, t), [weapon, title]), 'base64');
  writeFileSync(file, data);
  console.log(`${file}: ${(data.length / 1e6).toFixed(1)} MB`);
} finally {
  await browser.close();
  await server.close();
}
