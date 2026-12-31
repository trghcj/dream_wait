import { expect, test } from '@playwright/test';
import { PerspectiveCamera, Vector3 } from 'three';
import { aim } from '../src/scene/view';
import { frameAt } from '../src/timeline';

/** Firefox notes that Three.js fills some textures later; nothing is wrong with the picture. */
const HARMLESS = /incurring lazy initialization|After reporting 32, no further warnings/;

for (const [name, width, height] of [['wide', 1440, 900], ['phone', 390, 844]] as const) {
  for (const beat of [0, 3, 8, 13]) {
    test(`${name} at beat ${beat} draws without errors`, async ({ page }) => {
      const problems: string[] = [];
      page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !HARMLESS.test(m.text())) problems.push(m.text()); });
      page.on('pageerror', (e) => problems.push(String(e)));
      await page.setViewportSize({ width, height });
      await page.goto(`/?beat=${beat}`);
      await page.locator('html[data-ready]').waitFor();
      const shot = await page.locator('#scene').screenshot({ path: `test-results/${name}-${beat}.png` });
      expect(problems).toEqual([]);
      expect(shot.length).toBeGreaterThan(150_000);    // a flat picture of this size packs into a few KB
    });
  }
}

test('the scene comes back after the browser drops its graphics, as phones do', async ({ page }) => {
  await page.goto('/?beat=8');
  await page.locator('html[data-ready]').waitFor();
  await page.addStyleTag({ content: '#music, h1 { visibility: hidden }' });
  const before = await page.locator('#scene').screenshot();
  await page.evaluate(async () => {
    const lose = document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    await new Promise((r) => setTimeout(r, 300));
    lose.restoreContext();
  });
  await page.waitForTimeout(4000);
  const after = await page.locator('#scene').screenshot({ path: 'test-results/restored.png' });
  expect(await page.locator('#scene').count()).toBe(1);
  expect(after.length / before.length).toBeGreaterThan(0.97);     // a scene without its sand or sky packs much smaller
  expect(after.length / before.length).toBeLessThan(1.03);
});

test('the beach and sea stay fixed to the ground while the camera moves', async ({ page }) => {
  const W = 900, H = 900, TILE = 4;
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // paint where on the ground each pixel lies, in place of its color
  await page.addInitScript((tile) => {
    const original = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
      // everything else draws nothing: glowing blue butterflies would pass for ground
      const ground = source.includes('sampler2D uPano, uSand') ? `vec4(fract(ground.xz / ${tile}.), 1., 1.)` : 'vec4(0.)';
      const end = this.getShaderParameter(shader, this.SHADER_TYPE) === this.FRAGMENT_SHADER ? source.lastIndexOf('}') : -1;
      original.call(this, shader, end < 0 ? source : `${source.slice(0, end)} gl_FragColor = ${ground}; }`);
    };
  }, TILE);
  for (const beat of [9.6, 9.65]) {
    await page.goto(`/?beat=${beat}`);
    await page.locator('html[data-ready]').waitFor();
    const covered = await page.evaluate(() => innerHeight - document.querySelector('#music')!.getBoundingClientRect().top);
    await page.addStyleTag({ content: 'body > *:not(#scene) { visibility: hidden }' });
    const png = (await page.locator('#scene').screenshot()).toString('base64');
    const seen = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data: all, width } = context.getImageData(0, 0, image.width, image.height), found: number[][] = [];
      for (let y = 600; y < 900; y += 7) for (let x = 5; x < 900; x += 30) {
        const i = (y * width + x) * 4;
        if (all[i + 2] === 255) found.push([x, y, all[i] / 255, all[i + 1] / 255]);
      }
      return found;
    }, png);

    const camera = new PerspectiveCamera(38, 1, 0.5, 90000), f = frameAt(beat);
    aim(camera, { ...f.camera, distance: f.camera.distance - 0.14 * Math.max(0, f.pulse - 0.42) / 0.58 }, W, H, covered);
    let worst = 0;
    for (const [x, y, u, v] of seen) {
      const ray = new Vector3(((x + 0.5) / W) * 2 - 1, 1 - ((y + 0.5) / H) * 2, 0.5).unproject(camera).sub(camera.position);
      const at = ray.multiplyScalar(-camera.position.y / ray.y).add(camera.position);
      const off = (a: number, b: number) => { const d = a / TILE - b; return Math.abs(d - Math.round(d)) * TILE; };
      worst = Math.max(worst, off(at.x, u), off(at.z, v));
    }
    expect(seen.length).toBeGreaterThan(500);
    expect(worst, `metres off at beat ${beat}`).toBeLessThan(0.012);     // colors come in steps of 0.016
  }
});

test('the quality menu is drawn in our colors, not pale text on the system white', async ({ page }) => {
  await page.goto('/?beat=8');
  await expect(page.locator('#quality')).toHaveCSS('appearance', 'none');
});

test('the picture never goes blank when the quality steps down', async ({ page }) => {
  // slow every frame, and note frames that end with the canvas resized (so cleared) and not drawn again
  await page.addInitScript(() => {
    const seen = { resized: 0, blank: 0 };
    let empty = false;
    Object.assign(window, { seen });
    for (const side of ['width', 'height'] as const) {
      const own = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side)!;
      Object.defineProperty(HTMLCanvasElement.prototype, side, { ...own, set(v) { own.set!.call(this, v); if (this.id === 'scene') { empty = true; seen.resized++; } } });
    }
    const gl = WebGL2RenderingContext.prototype;
    for (const name of ['drawArrays', 'drawElements'] as const) {
      const own = gl[name] as (...a: unknown[]) => void;
      Object.assign(gl, { [name](this: unknown, ...a: unknown[]) { empty = false; own.apply(this, a); } });
    }
    const frame = window.requestAnimationFrame;
    window.requestAnimationFrame = (f) => frame.call(window, (t) => {
      const until = performance.now() + 60;
      while (performance.now() < until);
      f(t);
      if (empty) seen.blank++;
    });
  });
  await page.goto('/');
  await page.locator('html[data-ready]').waitFor();
  const seen = () => page.evaluate(() => (window as unknown as { seen: { resized: number; blank: number } }).seen);
  const { resized } = await seen();
  await expect.poll(async () => (await seen()).resized, { timeout: 20_000 }).toBeGreaterThan(resized);
  expect((await seen()).blank).toBe(0);
});
