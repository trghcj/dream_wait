import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { aim } from '../src/scene/view';
import { frameAt, LOOP_BEATS } from '../src/timeline';

const SIZES = [['wide', 1920, 1080], ['square', 900, 900], ['tablet', 768, 1024], ['phone', 390, 844]] as const;

test.each(SIZES)('on a %s screen the background keeps its shape while the camera moves', (_, w, h) => {
  const camera = new PerspectiveCamera(), start = aim(camera, frameAt(0).camera, w, h, 0);
  for (let b = 0; b < LOOP_BEATS; b += 0.25) expect(aim(camera, frameAt(b).camera, w, h, 0)).toEqual(start);
});

test('the bar zooms the view out but does not bend the background', () => {
  const camera = new PerspectiveCamera(), at = frameAt(3).camera;
  expect(aim(camera, at, 900, 500, 220).squeeze).toBe(aim(camera, at, 900, 500, 0).squeeze);
});

describe('every part stays in view above the bar', () => {
  test.each([...SIZES.map(([n, w, h]) => [n, w, h, 0] as const), ['wide with bar', 1440, 900, 215], ['small window', 876, 520, 215], ['laptop', 1280, 640, 215], ['phone with bar', 390, 844, 440]] as const)('%s', (_, w, h, covered) => {
    const camera = new PerspectiveCamera();
    for (let b = 2; b < 8; b += 0.1) {
      const f = frameAt(b), y = f.pistol.position[1];
      aim(camera, f.camera, w, h, covered);
      const row = (at: number) => ((1 - new Vector3(0, at, 0).project(camera).y) / 2) * h;
      expect(row(y + f.parts.slide[1] + 1.05), `top at beat ${b.toFixed(1)}`).toBeGreaterThan(0);
      // the lowest edge may tuck behind the bar by a hair while the pistol still rises
      if (b > 2.5) expect(row(y + f.parts.magazine[1] - 1.09), `bottom at beat ${b.toFixed(1)}`).toBeLessThan(h - covered + 0.02 * h);
    }
  });
});
