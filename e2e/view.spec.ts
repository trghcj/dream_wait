import { statSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { button, listen, still } from './watch';

const open = async (page: Page, at = '/') => { await page.goto(at); await page.locator('html[data-ready]').waitFor(); };
const same = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);

test('hides the weapon with its menu, zooms with buttons, keys and wheel, and brings everything back', async ({ page }) => {
  test.setTimeout(240_000);
  await listen(page);
  await open(page, '/?beat=9.6&weapon=wisp');
  const menu = page.locator('#weapons'), start = await still(page), picture = () => page.screenshot({ clip: { x: 400, y: 60, width: 500, height: 420 } });
  await expect(button(page, 'Zoom in')).toBeHidden();
  await page.keyboard.press('+');                       // nothing to zoom yet
  expect(await still(page)).toEqual(start);

  const whole = await picture();
  await button(page, 'Hide weapon').click();
  await expect(menu).toBeHidden();
  expect(await still(page), 'the camera stays').toEqual(start);
  await expect.poll(async () => (await picture()).equals(whole)).toBe(false);

  await button(page, 'Zoom in').click();
  const near = await still(page);
  expect(same(near, start)).toBe(false);
  await button(page, 'Reset view').click();
  expect(same(await still(page), start), 'reset').toBe(true);
  await page.keyboard.press('+');
  expect(same(await still(page), near), 'the key + is the button').toBe(true);
  await page.keyboard.press('-');
  await page.keyboard.press('-');
  expect(same(await still(page), start)).toBe(false);
  await page.keyboard.press('0');
  expect(same(await still(page), start), 'the key 0').toBe(true);
  await page.mouse.move(640, 300);
  await page.mouse.wheel(0, -300);
  await expect(button(page, 'Reset view')).toHaveAttribute('aria-disabled', 'false');
  expect(same(await still(page), start)).toBe(false);

  await button(page, 'Show weapon').click();
  await expect(menu).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Wisp, Compact SMG' })).toBeChecked();
  await expect(button(page, 'Zoom in')).toBeHidden();
  expect(same(await still(page), start), 'as it was').toBe(true);
});

test('the menu hides alone and keeps the choice, and choosing one brings a hidden weapon back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, '/?weapon=dusk');
  const menu = page.locator('#weapons');
  await button(page, 'Hide menu').click();
  await expect(menu).toBeHidden();
  await expect(button(page, 'Hide weapon')).toBeVisible();
  await button(page, 'Show menu').click();
  await expect(menu).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Dusk, Pistol' })).toBeChecked();
  await button(page, 'Hide weapon').click();
  await page.waitForTimeout(1500);
  await button(page, 'Show menu').click();
  await expect(button(page, 'Show weapon')).toBeVisible();
  await page.getByRole('radio', { name: 'Anvil, Shotgun' }).check();
  await expect(button(page, 'Hide weapon')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});

test('the buttons fit beside the title and the menu on every screen', async ({ page }) => {
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const boxes = (s: string) => page.locator(s).evaluateAll((all) => all.map((e) => { const { left, top, right, bottom } = e.getBoundingClientRect(); return { left, top, right, bottom }; }));
  const check = async (width: number, height: number, zoom: boolean) => {
    await page.setViewportSize({ width, height });
    const at = `${width}x${height}${zoom ? ' zooming' : ''}`, all = await boxes(zoom ? '#view button, #view a' : '#view > button, #view > a'), others = await boxes('header, #weapons');
    expect(all.length).toBe(zoom ? 6 : 3);
    for (const b of all) {
      expect(Math.min(b.left, b.top, width - b.right, height - b.bottom), `inside at ${at}`).toBeGreaterThanOrEqual(0);
      expect(Math.min(b.right - b.left, b.bottom - b.top), `big enough at ${at}`).toBeGreaterThan(43.9);
      for (const o of others) expect(b.right <= o.left || o.right <= b.left || b.bottom <= o.top || o.bottom <= b.top, `apart at ${at}`).toBe(true);
    }
  };
  const SIZES = [[1920, 1080], [1280, 800], [1024, 768], [941, 740], [900, 700], [1024, 1366], [820, 1180], [768, 1024], [601, 800], [600, 800], [430, 932], [412, 915], [393, 852], [390, 844], [389, 700], [375, 812], [360, 640], [320, 568], [844, 390], [761, 400], [667, 375], [568, 320]];
  for (const [w, h] of SIZES) await check(w, h, false);
  await button(page, 'Hide weapon').click();
  await button(page, 'Show menu').click();              // the fullest it gets
  for (const [w, h] of SIZES) await check(w, h, true);
});

test('the video can be downloaded, and it is a whole film', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const link = page.getByRole('link', { name: 'Download video' });
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('dreams-wait.mp4');
  expect(statSync(await download.path()).size).toBe(statSync('public/dreams-wait.mp4').size);
  expect(statSync('public/dreams-wait.mp4').size / 1e6, 'the size said on the button').toBeCloseTo(Number(/(\d+) MB/.exec((await link.getAttribute('title'))!)![1]), -0.5);
  if (browserName === 'chromium') expect(await page.evaluate(() => new Promise((done) => {
    const v = Object.assign(document.createElement('video'), { src: './dreams-wait.mp4', muted: true });
    v.onloadeddata = () => done([Math.round(v.duration * 10) / 10, v.videoWidth, v.videoHeight]);
    v.onerror = () => done(v.error?.message);
  }))).toEqual([16.4, 1920, 1080]);
});
