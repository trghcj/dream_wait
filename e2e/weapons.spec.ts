import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page, at = '/') => { await page.goto(at); await page.locator('html[data-ready]').waitFor(); };
const NAMES = ['Warden, Assault rifle', 'Dusk, Pistol', 'Meridian, Precision rifle', 'Wisp, Compact SMG', 'Anvil, Shotgun'];

test('each of the five weapons can be chosen, and each looks different', async ({ page }) => {
  await open(page, '/?beat=9.6');
  const menu = page.getByRole('group', { name: 'Choose a weapon' });
  await expect(menu.getByRole('radio')).toHaveCount(5);
  await expect(menu.getByRole('radio', { name: NAMES[0] })).toBeChecked();
  const seen: Buffer[] = [];
  for (const name of NAMES) {
    await menu.getByRole('radio', { name }).check();
    await expect(menu.getByRole('radio', { checked: true })).toHaveCount(1);
    let picture = Buffer.alloc(0);
    await expect.poll(async () => { picture = await page.screenshot({ clip: { x: 400, y: 100, width: 600, height: 400 } }); return seen.some((other) => picture.equals(other)); }, { timeout: 15_000 }).toBe(false);
    seen.push(picture);
  }
  for (const img of await menu.locator('img').all()) expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(440);
});

test('the menu works with the arrow keys, and while the loop runs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, '/?weapon=dusk');
  const radio = (i: number) => page.getByRole('radio', { name: NAMES[i] });
  await expect(radio(1)).toBeChecked();
  await radio(1).focus();
  await page.keyboard.press('ArrowRight');
  await expect(radio(2)).toBeChecked();
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowRight');         // changes its mind halfway
  await expect(radio(3)).toBeChecked();
  await page.waitForTimeout(2500);
  expect(errors).toEqual([]);
});

for (const [width, height] of [[1920, 1080], [1280, 800], [1024, 768], [1024, 1366], [768, 1024], [390, 844], [320, 568], [844, 390], [667, 375]]) {
  test(`the menu fits beside the title at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, '/?beat=8');
    const menu = (await page.locator('#weapons').boundingBox())!, title = (await page.locator('header').boundingBox())!;
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.y).toBeGreaterThanOrEqual(0);
    expect(menu.x + menu.width).toBeLessThanOrEqual(width);
    expect(menu.y + menu.height).toBeLessThanOrEqual(height);
    expect(menu.x + menu.width <= title.x || title.x + title.width <= menu.x || menu.y + menu.height <= title.y || title.y + title.height <= menu.y, 'apart from the title').toBe(true);
    for (const label of await page.locator('#weapons label').all()) {
      const box = (await label.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(await label.evaluate((l) => l.scrollWidth <= l.clientWidth + 1)).toBe(true);
    }
  });
}

for (const [width, height] of [[1280, 720], [390, 844]]) {
  test(`the title starts small behind the mountains and ends in its place at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, '/?beat=8');
    const place = await page.locator('h1').boundingBox();
    await open(page);
    const header = page.locator('header');
    const start = (await page.locator('h1').boundingBox())!;
    expect(start.width).toBeLessThan(place!.width * 0.6);
    expect(await header.evaluate((h) => h.style.clipPath)).toContain('polygon');
    // on its whole way it stays on the page
    const left = await page.evaluate(() => new Promise<number>((done) => {
      const h = document.querySelector('header')!; let least = Infinity;
      const look = () => { if (!h.classList.contains('arriving')) return done(least); least = Math.min(least, h.querySelector('h1')!.getBoundingClientRect().left); requestAnimationFrame(look); };
      look();
    }));
    expect(left).toBeGreaterThanOrEqual(0);
    await expect(header).not.toHaveClass(/arriving/);
    expect(await page.locator('h1').boundingBox()).toEqual(place);
    expect(await header.evaluate((h) => [h.style.transform, h.style.clipPath, h.style.opacity, h.querySelectorAll('i').length])).toEqual(['', '', '', 0]);
    await expect(page.getByText('A midnight garden by the sea')).toBeVisible();
  });
}

test('with reduced motion the title is in place at once, and a weapon changes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expect(page.locator('header')).not.toHaveClass(/arriving/);
  const before = await page.locator('#scene').screenshot();
  await page.getByRole('radio', { name: NAMES[4] }).check();
  await expect.poll(async () => before.equals(await page.locator('#scene').screenshot()), { timeout: 15_000 }).toBe(false);
});
