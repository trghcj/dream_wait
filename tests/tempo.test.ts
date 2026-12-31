import { expect, test } from 'vitest';
import { detectTempo, foldBpm, TapTempo } from '../src/tempo';
import { clicks, noise } from './signals';

const RATE = 22050;

test.each([[120, 120], [66, 66], [48, 96], [100, 100], [174, 87]])('folds %i BPM to %i', (from, to) => {
  expect(foldBpm(from)).toBe(to);
});

test.each([[66, 66], [90, 90], [128, 128], [170, 85]])('finds the beat of a %i BPM click track', (bpm, folded) => {
  const t = detectTempo(clicks({ bpm, offset: 0.25, seconds: 30, rate: RATE }), RATE)!;
  expect(Math.abs(t.bpm - folded)).toBeLessThan(0.5);
  const beat = 60 / bpm, err = (((t.offset - 0.25) % beat) + beat) % beat;
  expect(Math.min(err, beat - err)).toBeLessThan(0.04);
});

test('finds the beat under noise', () => {
  const s = clicks({ bpm: 80, offset: 0.1, seconds: 30, rate: RATE });
  noise(s.length, 0.08).forEach((v, i) => { s[i] += v; });
  expect(Math.abs(detectTempo(s, RATE)!.bpm - 80)).toBeLessThan(0.5);
});

test('silence, steady noise and very short sounds have no tempo', () => {
  expect(detectTempo(new Float32Array(RATE * 20), RATE)).toBeNull();
  expect(detectTempo(noise(RATE * 20), RATE)).toBeNull();
  expect(detectTempo(clicks({ bpm: 90, offset: 0, seconds: 1, rate: RATE }), RATE)).toBeNull();
});

test('tapping needs four taps, and starts over after a 2 s pause', () => {
  const t = new TapTempo();
  expect([0, 0.8, 1.6].map((s) => t.tap(s))).toEqual([null, null, null]);
  const tempo = t.tap(2.4)!;
  expect(tempo.bpm).toBeCloseTo(75);
  expect(tempo.offset).toBeCloseTo(2.4);
  expect(t.tap(9)).toBeNull();
});

test.each([[123.4, 123.4], [97.3, 97.3], [118.9, 118.9], [141.7, 70.85], [171.3, 85.65]])('%d BPM is found exactly enough to stay on the beat for a whole song', (played, folded) => {
  const s = clicks({ bpm: played, offset: 0.3, seconds: 90, rate: RATE });
  noise(s.length, 0.05).forEach((v, i) => { s[i] += v; });
  const { bpm } = detectTempo(s, RATE)!;
  const beatsLost = Math.abs(bpm - folded) * 4;       // after four minutes
  expect(beatsLost).toBeLessThan(0.1);
});

test('many unsteady taps still give a steady tempo', () => {
  const t = new TapTempo();
  let tempo = null;
  for (let i = 0; i < 24; i++) tempo = t.tap(i * 0.6 + 0.03 * Math.sin(i * 7.3) + (i === 23 ? 0.03 : 0));
  expect(tempo!.bpm).toBeCloseTo(100, 0);
  expect(Math.abs(tempo!.bpm - 100)).toBeLessThan(0.3);
  expect(Math.abs(tempo!.offset - 23 * 0.6)).toBeLessThan(0.02);
});
test('a hint chooses the tempo and which half of the beats counts', () => {
  const s = clicks({ bpm: 88, offset: 0.3, seconds: 15, rate: RATE }), half = 30 / 88;
  const t = detectTempo(s, RATE, { bpm: 89, offset: 14 * 2 * half + 0.3 + half + 0.03 })!;
  expect(t.bpm).toBeCloseTo(88, 0);
  const beats = ((t.offset - 0.3 - half) * 88) / 60;
  expect(Math.abs(beats - Math.round(beats))).toBeLessThan(0.08);
});
