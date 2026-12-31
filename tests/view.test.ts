import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { CLOSEST, FARTHEST, HIGHEST, LOWEST } from '../src/look';
import { aim, lens } from '../src/scene/view';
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

describe('zooming', () => {
  const at = frameAt(8).camera;
  const look = (w: number, h: number, zoom: number, camera = new PerspectiveCamera()) => ({ camera, view: aim(camera, at, w, h, 0, zoom) });
  test.each([...SIZES, ['very wide', 2560, 1080] as const])('on a %s screen it goes closer and further away, looks the same way, and stays on the painting', (_, w, h) => {
    const plain = look(w, h, 1), same = new PerspectiveCamera();
    aim(same, at, w, h, 0);
    expect(plain.camera.projectionMatrix).toEqual(same.projectionMatrix);
    let last = 0;
    for (const zoom of [FARTHEST, 1, 2, CLOSEST]) {
      const { camera, view } = look(w, h, zoom);
      expect(view.squeeze).toBe(plain.view.squeeze);
      expect(camera.getWorldDirection(new Vector3()).distanceTo(plain.camera.getWorldDirection(new Vector3()))).toBeLessThan(1e-9);
      expect(camera.position.y).toBeGreaterThan(1);
      expect(camera.position.z).toBeGreaterThan(4.4);              // plants, petals and butterflies end before this
      const size = 1 / view.tan / camera.position.length();
      expect(size).toBeGreaterThan(last);
      last = size;
    }
    // the painting covers 1.39 to each side; the camera turns by up to 0.4
    const { view } = look(w, h, FARTHEST);
    expect((Math.atan(view.tan * w / h) + 0.4) * view.squeeze).toBeLessThan(1.39);
  });
});

test.each([...SIZES, ['very wide', 2560, 1080] as const])('moved by hand on a %s screen it stays on the painting, above the plants, and clear of everything', (_, w, h) => {
  for (const zoom of [FARTHEST, 1, CLOSEST]) {
    const { tan, squeeze, side } = lens(w, h, 0, zoom);
    expect(side).toBeGreaterThan(0.3);
    expect((Math.atan(tan * w / h) + side) * squeeze).toBeLessThan(1.39);
    for (const azimuth of [-side, 0, side]) for (const elevation of [LOWEST, HIGHEST]) for (const distance of [6.9, 8.4]) {
      const camera = new PerspectiveCamera();
      aim(camera, { azimuth, elevation, distance }, w, h, 0, zoom);
      expect(camera.position.y).toBeGreaterThan(1);
      expect(Math.hypot(camera.position.x, camera.position.z)).toBeGreaterThan(5.8);     // the nearest reeds stand at 5.6
      const horizon = new Vector3(0, camera.position.y, 0).sub(camera.position).normalize().multiplyScalar(5e4).setY(0).add(camera.position).project(camera);
      expect(Math.abs(horizon.y)).toBeLessThan(0.95);       // never only sand or only sky
    }
  }
});
