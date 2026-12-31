import { describe, expect, test } from 'vitest';
import { Change } from '../src/change';
import { frameAt, type Frame } from '../src/timeline';

const BPS = 66 / 60;
const run = (c: Change, from: number, to: number, each: (f: Frame, t: number) => void, start = 0) => { for (let t = from; t < to; t += 1 / 60) each(c.frame(t, start + t * BPS), t); };

test('without a choice the loop is untouched', () => {
  const c = new Change(0);
  run(c, 0, 20, (f, t) => expect(f).toEqual(frameAt(t * BPS)));
});

describe.each([0, 1.2, 3.3, 5.7, 8.4, 10.1, 12.9, 15, 17.3])('chosen at beat %s', (start) => {
  test('the weapon changes unseen, floats in pieces, and is whole again within ten seconds', () => {
    const c = new Change(0);
    c.frame(0, start);
    c.ask(3, 0);
    let last = c.frame(0, start), swapped = 0, whole = 0;
    run(c, 1 / 60, 10, (f, t) => {
      if (c.weapon === 3 && !swapped) { swapped = t; expect(f.dissolve).toBeGreaterThan(0.99); expect(last.dissolve).toBeGreaterThan(0.99); expect(f.beat).toBeLessThan(2.6); }
      if (swapped && !whole && f.beat >= 8 && f.dissolve === 0) whole = t;
      // nothing jumps
      expect(Math.abs(f.dissolve - last.dissolve)).toBeLessThan(0.12);
      for (const k of ['azimuth', 'elevation', 'distance'] as const) expect(Math.abs(f.camera[k] - last.camera[k])).toBeLessThan(0.05);
      for (const k of ['sky', 'tent', 'bloom'] as const) expect(Math.abs(f[k] - last[k])).toBeLessThan(0.15);
      if (f.dissolve > 0.3 || swapped) expect(Math.abs(f.pistol.position[1] - last.pistol.position[1])).toBeLessThan(0.15);
      last = f;
    }, start);
    expect(swapped).toBeGreaterThan(0.9);
    expect(swapped).toBeLessThan(1.3);
    expect(whole).toBeGreaterThan(5);
  });
  test('it stays on the beat', () => {
    const c = new Change(0);
    c.ask(1, 0);
    run(c, 0, 6, (f, t) => { const off = f.beat - (start + t * BPS); expect(Math.abs(off - Math.round(off))).toBeLessThan(1e-6); }, start);
  });
});

test('changing your mind halfway shows only the last choice', () => {
  const c = new Change(0), shown = new Set<number>();
  c.ask(1, 0);
  run(c, 0, 0.4, () => shown.add(c.weapon));
  c.ask(2, 0.4);
  run(c, 0.4, 8, () => shown.add(c.weapon));
  expect([...shown]).toEqual([0, 2]);
});

describe.each([0.5, 3.3, 8.4, 11.9, 14, 17.3])('brought back at beat %s after it was hidden', (start) => {
  test('its pieces float in at once, come together in time, and nothing jumps', () => {
    const c = new Change(2);
    let last = c.frame(0, start), whole = 0;
    c.enter(0);
    expect(c.weapon).toBe(2);
    run(c, 1 / 60, 9, (f, t) => {
      const off = f.beat - (start + t * BPS);
      expect(Math.abs(off - Math.round(off))).toBeLessThan(1e-6);
      expect(Math.abs(f.dissolve - last.dissolve)).toBeLessThan(0.12);
      for (const k of ['azimuth', 'elevation', 'distance'] as const) expect(Math.abs(f.camera[k] - last.camera[k])).toBeLessThan(0.05);
      if (t > 1.6 && t < 7.5) expect(f.dissolve).toBe(0);
      if (!whole && t > 2 && f.beat >= 8) whole = t;
      last = f;
    }, start);
    expect(whole).toBeLessThan(7);
  });
});

test('another weapon can be brought in while none is seen, even in the middle of a change', () => {
  const c = new Change(0);
  c.ask(1, 0);
  let last = c.frame(0, 9);
  run(c, 0, 1.8, (f) => { last = f; }, 9);
  c.enter(1.8, 4);
  run(c, 1.8, 8, (f) => {
    expect(c.weapon).toBe(4);
    for (const k of ['azimuth', 'elevation', 'distance'] as const) expect(Math.abs(f.camera[k] - last.camera[k])).toBeLessThan(0.05);
    last = f;
  }, 9);
});
