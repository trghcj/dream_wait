import { describe, expect, test } from 'vitest';
import { CLOSEST, FARTHEST, HIGHEST, Look, LOWEST } from '../src/look';

const run = (l: Look, seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 1 / 60) { l.step(1 / 60); each?.(); } };

test('at first the weapon and the menu are there and nothing is zoomed', () => {
  const l = new Look();
  run(l, 1);
  expect([l.shown, l.zoom, l.hidden, l.menu]).toEqual([1, 1, false, true]);
});

test('hiding the weapon fades it in small steps, and closes the menu', () => {
  const l = new Look();
  l.hide();
  expect([l.hidden, l.menu, l.shown]).toEqual([true, false, 1]);
  let last = 1;
  run(l, 1.5, () => { expect(l.shown).toBeLessThanOrEqual(last); expect(last - l.shown).toBeLessThan(0.05); last = l.shown; });
  expect(l.shown).toBe(0);
});

test('showing it again brings the menu back only if it was open before', () => {
  for (const open of [true, false]) {
    const l = new Look();
    if (!open) l.toggleMenu();
    l.hide();
    l.show();
    run(l, 1.5);
    expect([l.shown, l.menu]).toEqual([1, open]);
  }
});

test('the menu opens and closes without touching the weapon', () => {
  const l = new Look();
  l.toggleMenu();
  expect([l.menu, l.hidden]).toEqual([false, false]);
  l.hide();
  l.toggleMenu();
  expect([l.menu, l.hidden]).toEqual([true, true]);
});

describe('zoom', () => {
  test('works only while the weapon is hidden', () => {
    const l = new Look();
    l.zoomBy(2);
    run(l, 2);
    expect(l.zoom).toBe(1);
  });
  test('moves smoothly, stops at its limits, and comes back exactly', () => {
    const l = new Look();
    l.hide();
    let last = 1;
    const calm = () => { expect(Math.abs(Math.log(l.zoom / last))).toBeLessThan(0.12); last = l.zoom; };
    for (let i = 0; i < 20; i++) l.zoomBy(1.5);
    expect(l.atMost).toBe(true);
    run(l, 3, calm);
    expect(l.zoom).toBeCloseTo(CLOSEST, 3);
    for (let i = 0; i < 40; i++) l.zoomBy(1 / 1.5);
    expect(l.atLeast).toBe(true);
    run(l, 3, calm);
    expect(l.zoom).toBeCloseTo(FARTHEST, 3);
    l.reset();
    run(l, 4, calm);
    expect(l.zoom).toBe(1);
  });
  test('ends when the weapon comes back', () => {
    const l = new Look();
    l.hide();
    l.zoomBy(2);
    run(l, 2);
    l.show();
    run(l, 4);
    expect(l.zoom).toBe(1);
  });
  test('with reduced motion everything is there at once', () => {
    const l = new Look(true);
    l.hide();
    l.zoomBy(2);
    l.step(1 / 60);
    expect([l.shown, l.zoom]).toEqual([0, 2]);
  });
});

describe('the camera', () => {
  const auto = (t: number) => ({ azimuth: 0.3 * Math.sin(t), elevation: -0.06 + 0.02 * Math.cos(t), distance: 8 + 0.5 * Math.sin(2 * t) });
  /** runs for some time and checks that nothing jumps */
  const fly = (l: Look, from: number, seconds: number, side = 0.8) => {
    let last = l.steer(auto(from), 0, side);
    for (let t = from; t < from + seconds; t += 1 / 60) {
      const p = l.steer(auto(t), 1 / 60, side);
      for (const k of ['azimuth', 'elevation', 'distance'] as const) expect(Math.abs(p[k] - last[k])).toBeLessThan(0.06);
      last = p;
    }
    return last;
  };
  test('follows the loop while the weapon is there', () => {
    const l = new Look();
    for (let t = 0; t < 5; t += 0.1) expect(l.steer(auto(t), 0.1, 0.8)).toEqual(auto(t));
  });
  test('stands still where it was from the moment the weapon is hidden', () => {
    const l = new Look(), before = l.steer(auto(1), 0.1, 0.8);
    l.hide();
    for (let t = 1; t < 9; t += 0.1) expect(l.steer(auto(t), 0.1, 0.8)).toEqual(before);
  });
  test('is moved by hand, smoothly and within its limits, and stops', () => {
    const l = new Look();
    fly(l, 0, 1);
    l.hide();
    const start = fly(l, 1, 0.5);
    l.turnBy(0.2, 0.05);
    const moved = fly(l, 1.5, 1.5);
    expect(moved.azimuth).toBeCloseTo(start.azimuth + 0.2, 4);
    expect(moved.elevation).toBeCloseTo(start.elevation + 0.05, 4);
    expect(moved.distance).toBe(start.distance);
    for (let i = 0; i < 50; i++) { l.turnBy(0.05, 0.05); l.steer(auto(3), 1 / 60, 0.8); }
    let p = l.steer(auto(3), 1, 0.8);
    expect(p.azimuth).toBeCloseTo(0.8, 6);
    expect(p.elevation).toBeCloseTo(HIGHEST, 6);
    l.turnBy(-0.1, 0);                                     // no dead way back after pushing against the end
    expect(l.steer(auto(3), 1, 0.8).azimuth).toBeCloseTo(0.7, 4);
    for (let i = 0; i < 50; i++) { l.turnBy(-0.05, -0.05); l.steer(auto(3), 1 / 60, 0.8); }
    p = l.steer(auto(3), 1, 0.8);
    expect(p.azimuth).toBeCloseTo(-0.8, 6);
    expect(p.elevation).toBeCloseTo(LOWEST, 6);
    l.reset();
    expect(l.atRest).toBe(true);
    p = fly(l, 4, 5);
    expect(p.azimuth).toBeCloseTo(start.azimuth, 4);
    expect(p.elevation).toBeCloseTo(start.elevation, 4);
  });
  test('goes back to the loop smoothly, also when hidden again on the way', () => {
    const l = new Look();
    fly(l, 0, 1);
    l.turnBy(0.5, 0);                                      // not by hand yet
    expect(fly(l, 1, 0.5).azimuth).toBeCloseTo(auto(1.5).azimuth, 1);
    l.hide();
    for (let t = 2; t < 2.5; t += 1 / 60) { l.turnBy(0.02, 0.003); l.steer(auto(t), 1 / 60, 0.8); }
    fly(l, 2.5, 1.5);
    l.show();
    fly(l, 4, 0.6);
    l.hide();
    const held = fly(l, 4.6, 0.5);
    expect(fly(l, 5.1, 1)).toEqual(held);
    l.show();
    fly(l, 6, 3);
    expect(l.steer(auto(9), 1 / 60, 0.8)).toEqual(auto(9));
  });
});
