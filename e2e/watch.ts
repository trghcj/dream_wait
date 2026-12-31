import { expect, type Page } from '@playwright/test';

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Listens in on what the scene sends to the sky's shader. Call it before opening the page. */
export async function listen(page: Page): Promise<void> {
  // listens in on what the scene sends to the sky's shader
  await page.addInitScript(() => {
    const names = new WeakMap<object, string>(), noted = { corner: [0, 0, 0], time: 0 }, gl = WebGL2RenderingContext.prototype;
    Object.assign(window, { seen: noted });
    const at = gl.getUniformLocation, vector = gl.uniform3fv, number = gl.uniform1f;
    gl.getUniformLocation = function (p, name) { const l = at.call(this, p, name); if (l) names.set(l, name); return l; };
    gl.uniform3fv = function (this: WebGL2RenderingContext, l: WebGLUniformLocation | null, v: Float32List, ...rest: number[]) { if (l && names.get(l)?.startsWith('uCorner')) noted.corner = [...v].slice(0, 12); (vector as (...a: unknown[]) => void).call(this, l, v, ...rest); } as never;
    gl.uniform1f = function (l, v) { if (l && names.get(l) === 'uTime') noted.time = v; number.call(this, l, v); };
  });
}
/** the camera and what else the shaders were told: the corners of the view, and the time of the weather */
export const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: { corner: number[]; time: number } }).seen);
/** waits until the camera stands still */
export async function still(page: Page): Promise<number[]> {
  let last = (await seen(page)).corner;
  await expect.poll(async () => { await page.waitForTimeout(500); const now = (await seen(page)).corner, same = now.every((v, i) => v === last[i]); last = now; return same; }, { timeout: 25_000, intervals: [1] }).toBe(true);
  return last;
}
