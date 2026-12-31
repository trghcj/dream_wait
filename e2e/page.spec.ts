import { expect, test, type Page } from '@playwright/test';
import { pass, settled } from './watch';

const open = async (page: Page, at = '/') => { await page.goto(at); await page.locator('html[data-ready]').waitFor(); };

test('the scene fills the window, with no music controls over it', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { name: 'Dreams wait' })).toBeVisible();
  expect(await page.locator('button:not(#view button), input:not([name=weapon]), select, form, #music').count()).toBe(0);
  const size = page.viewportSize()!;
  expect(await page.locator('#scene').boundingBox()).toEqual({ x: 0, y: 0, ...size });
});

for (const [width, height] of [[1920, 1080], [1280, 800], [1024, 768], [768, 1024], [390, 844], [320, 568], [844, 390]]) {
  test(`the title is whole and nothing scrolls at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, '/?beat=8');
    const box = (await page.locator('header').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([width, height]);
  });
}

test('the scene moves by itself, and stays still with reduced motion', async ({ page }) => {
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await settled(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  const before = await page.locator('#scene').screenshot();
  await pass(page, 700);
  expect(before.equals(await page.locator('#scene').screenshot())).toBe(false);
});

test('without WebGL 2 there is a picture and an explanation', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) { return a[0] === 'webgl2' ? null : real.apply(this, a); } as never;
  });
  await open(page);
  await expect(page.locator('#still')).toBeVisible();
  expect(await page.locator('#still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(800);
  await expect(page.getByText("Your browser can't show the 3D scene. Try an up-to-date Chrome, Edge, Safari or Firefox.")).toBeVisible();
});

test('nothing is requested from other sites', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) outside.push(r.url()); });
  await open(page);
  await page.waitForTimeout(500);
  expect(outside).toEqual([]);
});
