import { describe, expect, test } from 'vitest';
import { adrift, frameAt, LOOP_BEATS, SNAPS, type Frame, type Vec3 } from '../src/timeline';

const PARTS = ['slide', 'barrel', 'spring', 'frame', 'magazine'] as const;
const dist = (v: Vec3) => Math.hypot(...v);

/** Every value that is always visible. splash and wave are left out: they are progress, unseen at both 0 and 1. */
function flatten(f: Frame): number[] {
  return [...f.pistol.position, ...f.pistol.rotation, ...PARTS.flatMap((p) => f.parts[p]), ...[4, 5, 6, 7, 8].map((on) => adrift(f, on)),
    f.dissolve, f.sky, f.tent, f.bloom, f.camera.azimuth, f.camera.elevation, f.camera.distance];
}

describe('the loop', () => {
  test('is 18 beats and wraps any number', () => {
    expect(LOOP_BEATS).toBe(18);
    expect(frameAt(18)).toEqual(frameAt(0));
    expect(frameAt(-1)).toEqual(frameAt(17));
  });
  test('has no seam', () => {
    const before = frameAt(17.9999), start = frameAt(0), a = flatten(before), b = flatten(start);
    a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(0.01));
    expect([before.splash, before.wave]).toEqual([start.splash, start.wave]);
  });
  test('never jumps', () => {
    for (let b = 0; b < 18; b += 0.01) {
      const p = flatten(frameAt(b)), q = flatten(frameAt(b + 0.01));
      const jumps = p.map((v, i) => Math.abs(q[i] - v)), worst = jumps.findIndex((j) => !(j < 0.15));
      expect(worst, `value ${worst} at beat ${b.toFixed(2)} jumps by ${jumps[worst]}`).toBe(-1);
    }
  });
});

describe('the parts', () => {
  test('float apart by beat 3', () => {
    for (const p of ['slide', 'barrel', 'spring', 'magazine'] as const) expect(dist(frameAt(3).parts[p])).toBeGreaterThan(0.3);
  });
  test('each beat of the assembly moves something, and it arrives on the beat', () => {
    const at = (b: number) => frameAt(b).parts;
    expect(dist(at(1).magazine)).toBeCloseTo(0, 5);
    expect(dist(at(1.7).magazine)).toBeGreaterThan(0.8);
    expect(dist(at(2).slide)).toBeCloseTo(0, 5);
    expect(dist(at(2.7).slide)).toBeGreaterThan(0.8);
    expect(at(4).barrel).toEqual(at(4).slide);
    expect(at(3.4).barrel).not.toEqual(at(3.4).slide);
    expect(at(5).spring).toEqual(at(5).slide);
    expect(at(4.4).spring).not.toEqual(at(4.4).slide);
    expect(dist(at(5.3).slide)).toBeGreaterThan(0.8);
    expect(dist(at(6).slide)).toBeCloseTo(0, 5);
    expect(dist(at(7).magazine)).toBeLessThan(0.7 * dist(at(6).magazine));
    expect(dist(at(7).magazine)).toBeGreaterThan(0.2);
    expect(dist(at(8).magazine)).toBeCloseTo(0, 5);
  });
  test('the smaller pieces float in one after another, and all are home by beat 8', () => {
    for (const on of [4, 5, 6, 7, 8]) {
      expect(adrift(frameAt(1), on)).toBe(0);
      expect(adrift(frameAt(on - 1.2), on)).toBeGreaterThan(0.6);
      for (const b of [on, 9, 13, 17]) expect(adrift(frameAt(b), on)).toBe(0);
    }
  });
  test('a new weapon starts in pieces in the air, and goes on like any other', () => {
    const f = frameAt(1.7, true);
    expect(f.pistol.position[1]).toBeGreaterThan(2.2);
    expect(adrift(f, 4)).toBe(1);
    expect(dist(f.parts.slide)).toBeGreaterThan(0.8);
    for (let b = 3.1; b < 9; b += 0.1) expect(flatten(frameAt(b, true))).toEqual(flatten(frameAt(b)));
  });
  test('sparks fly where and when something clicks in', () => {
    for (const b of SNAPS) {
      expect(frameAt(b - 0.05).spark.progress).toBe(0);
      expect(frameAt(b + 0.1).spark.progress).toBeGreaterThan(0);
    }
    expect(frameAt(10).spark.progress).toBe(0);
  });
});

describe('the pulse', () => {
  test('peaks on every beat, hardest on the clicks, and has gone soft before the next', () => {
    for (let b = 0; b < 18; b++) {
      expect(frameAt(b).pulse).toBeGreaterThan(0.3);
      expect(frameAt(b + 0.7).pulse).toBeLessThan(0.3 * frameAt(b).pulse);
    }
    expect(frameAt(6).pulse).toBeGreaterThan(1.8 * frameAt(10).pulse);
  });
  test('swells in, without a jump', () => {
    for (let b = 0; b < 18; b += 0.005) expect(Math.abs(frameAt(b + 0.005).pulse - frameAt(b).pulse)).toBeLessThan(0.12);
  });
});

test('wave, sky, tent and shooting star start on their beats', () => {
  expect(frameAt(3.9).wave).toBe(0);
  expect(frameAt(4.5).wave).toBeGreaterThan(0);
  expect(frameAt(5.9).sky).toBe(0);
  expect(frameAt(7).sky).toBeGreaterThan(0.8);
  expect(frameAt(7.9).tent).toBe(0);
  expect(frameAt(7.9).star).toBe(0);
  expect(frameAt(8.3).star).toBeGreaterThan(0);
  expect(frameAt(8.5).tent).toBeGreaterThan(0.8);
});

test('turns to sand and back between beats 11 and 16', () => {
  expect(frameAt(9).dissolve).toBe(0);
  expect(frameAt(13).dissolve).toBeGreaterThan(0.6);
  expect(frameAt(16).dissolve).toBeCloseTo(0, 5);
});

test('the flowers open further with every click, and close before the loop starts again', () => {
  const after = SNAPS.map((s) => frameAt(s + 0.6).bloom);
  expect(after).toEqual([...after].sort((a, b) => a - b));
  expect(after.at(-1)).toBeCloseTo(1);
  expect(frameAt(3.9).bloom).toBe(0);
  expect(frameAt(15).bloom).toBe(0);
});
