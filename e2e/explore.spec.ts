import { expect, test } from '@playwright/test';
import { button, listen, seen, still } from './watch';

const yaw = ([x, , z]: number[]) => Math.atan2(x, -z);

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await page.locator('html[data-ready]').waitFor();
});

test('hiding the weapon stops the camera but not the garden; dragging moves it, and showing the weapon sets it going again', async ({ page }) => {
  test.setTimeout(240_000);
  const loop = (await seen(page)).corner;
  await expect.poll(async () => (await seen(page)).corner[0] !== loop[0], { message: 'the loop moves the camera' }).toBe(true);
  await page.mouse.move(700, 300);
  await page.mouse.down();
  await page.mouse.move(900, 300);                      // nothing happens yet
  await page.mouse.up();
  await expect(page.locator('html')).not.toHaveClass(/dragging|exploring/);

  await button(page, 'Hide weapon').click();
  const held = await still(page), { time } = await seen(page);
  await expect.poll(async () => (await seen(page)).time).toBeGreaterThan(time + 0.5);
  expect((await seen(page)).corner).toEqual(held);

  await page.mouse.move(700, 300);
  await page.mouse.down();
  await page.mouse.move(800, 330, { steps: 5 });
  await expect(page.locator('html')).toHaveClass(/dragging/);
  await page.mouse.up();
  const turned = await still(page);
  expect(yaw(turned) - yaw(held), 'the land follows the hand to the right').toBeLessThan(-0.05);
  expect(turned[1], 'and down').toBeGreaterThan(held[1]);
  await page.mouse.move(300, 300);                      // let go: no longer moves
  expect(await still(page)).toEqual(turned);

  // a drag that ends on a button does not press it, and one that begins there does not move the camera
  await page.mouse.down({ button: 'left' });
  const box = (await button(page, 'Show weapon').boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(button(page, 'Show weapon')).toBeVisible();

  await button(page, 'Reset view').click();
  const back = await still(page);
  back.forEach((v, i) => expect(v).toBeCloseTo(held[i], 2));

  await button(page, 'Show weapon').click();
  await expect(page.locator('html')).not.toHaveClass(/exploring/);
  const again = (await seen(page)).corner;
  await expect.poll(async () => (await seen(page)).corner[0] !== again[0]).toBe(true);
});

test('one finger looks around, two fingers zoom, and nothing scrolls', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Hide weapon').click();
  expect(await page.locator('html').evaluate((h) => getComputedStyle(h).touchAction)).toBe('none');
  const held = await still(page);
  const finger = (type: string, id: number, x: number, y: number) => page.evaluate(([type, id, x, y]) => {
    document.getElementById('scene')!.dispatchEvent(new PointerEvent(type as string, { bubbles: true, pointerId: id as number, pointerType: 'touch', clientX: x as number, clientY: y as number }));
  }, [type, id, x, y]);
  await finger('pointerdown', 11, 200, 300);
  await finger('pointermove', 11, 140, 300);
  await finger('pointerup', 11, 140, 300);
  const turned = await still(page);
  expect(yaw(turned) - yaw(held)).toBeGreaterThan(0.04);
  const width = (c: number[]) => Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]) / Math.hypot(...c.slice(0, 3));
  await finger('pointerdown', 11, 150, 300);
  await finger('pointerdown', 12, 250, 300);
  await finger('pointermove', 11, 110, 300);
  await finger('pointermove', 12, 290, 300);
  await finger('pointerup', 11, 110, 300);
  await finger('pointercancel', 12, 290, 300);
  await expect(page.locator('html')).not.toHaveClass(/dragging/);
  expect(width(await still(page))).toBeLessThan(width(turned) * 0.85);
  expect(await page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollHeight])).toEqual([0, 0, 844]);
});
