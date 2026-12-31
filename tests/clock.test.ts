import { describe, expect, test } from 'vitest';
import { chase, positionAt, realign } from '../src/clock';

test('song time becomes beats, counted from the first beat', () => {
  expect(positionAt(2.25, { bpm: 60, offset: 0.25 })).toBeCloseTo(2);
  expect(positionAt(0, { bpm: 60, offset: 0.25 })).toBeCloseTo(-0.25);
});

test.each([[130.2, 0.1], [3, 70.9], [5, 5]])('going from beat %d to %d moves the scene half a beat at most, on the beat', (from, to) => {
  const add = realign(from, to);
  expect(Number.isInteger(add)).toBe(true);
  expect(Math.abs(to + add - from)).toBeLessThanOrEqual(0.5);
});

describe('chase', () => {
  const run = (from: number, ahead: number, seconds: number) => {
    let shown = from; const steps: number[] = [];
    for (let i = 1; i <= seconds * 60; i++) {
      const next = chase(shown, i / 60 + ahead, 1 / 60);        // 60 BPM, 60 pictures a second
      steps.push(next - shown);
      shown = next;
    }
    return { shown, steps, target: seconds + ahead };
  };
  test.each([0.4, -0.4, 7.3])('meets a beat that is %f away without a jump or a step back', (ahead) => {
    const { shown, steps, target } = run(0, ahead, 8);
    const off = target - shown;
    expect(Math.abs(off - Math.round(off))).toBeLessThan(0.02);
    expect(Math.min(...steps)).toBeGreaterThan(0.012);
    expect(Math.max(...steps)).toBeLessThan(0.0215);
  });
});
