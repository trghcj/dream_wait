import { expect, test } from 'vitest';
import { Ear, type Heard } from '../src/ear';
import { clicks, noise } from './signals';

const RATE = 22_050;
/** feeds the sound in small pieces, as a browser does */
function listen(ear: Ear, sound: Float32Array): Heard[] {
  const out: Heard[] = [];
  for (let i = 0; i < sound.length; i += 2048) {
    const h = ear.hear(sound.subarray(i, i + 2048));
    if (h) out.push(h);
  }
  return out;
}
const join = (...parts: Float32Array[]) => {
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
};
/** distance from the nearest beat, in beats */
const miss = (h: Heard, beatAt: number, bpm: number) => {
  if (typeof h === 'string') throw new Error(h);
  const x = ((h.offset - beatAt) * bpm) / 60;
  return Math.abs(x - Math.round(x));
};

test('the beat is found within seconds and stays on the music for a minute', () => {
  const heard = listen(new Ear(RATE), clicks({ bpm: 88, offset: 0.3, seconds: 60, rate: RATE }));
  expect(heard.length).toBeGreaterThan(20);
  for (const h of heard) {
    expect(h).toMatchObject({ bpm: expect.closeTo(88, 0) });
    expect(miss(h, 0.3, 88)).toBeLessThan(0.08);
  }
});
test('a new song in the tab is followed', () => {
  const heard = listen(new Ear(RATE), join(clicks({ bpm: 70, offset: 0, seconds: 20, rate: RATE }), clicks({ bpm: 92, offset: 0, seconds: 30, rate: RATE })));
  const last = heard.at(-1)!;
  expect(last).toMatchObject({ bpm: expect.closeTo(92, 0) });
  expect(miss(last, 20, 92)).toBeLessThan(0.08);
});
test('one odd moment does not change the tempo', () => {
  const ear = new Ear(RATE);
  listen(ear, clicks({ bpm: 80, offset: 0, seconds: 20, rate: RATE }));
  expect(ear.weigh({ bpm: 95, offset: 19 })).toMatchObject({ bpm: expect.closeTo(80, 0) });
});
test('twice the tempo is the same beat, not a new one', () => {
  const ear = new Ear(RATE);
  ear.weigh({ bpm: 51, offset: 0 }); ear.weigh({ bpm: 51, offset: 0 });
  expect(ear.weigh({ bpm: 98, offset: 60 / 98 })).toEqual({ bpm: 49, offset: expect.closeTo(120 / 98) });
});
test('a few looks at the off-beat do not flip a beat that has long been clear', () => {
  const ear = new Ear(RATE), on = { bpm: 80, offset: 0 }, off = { bpm: 80, offset: 0.375 };
  for (let i = 0; i < 8; i++) ear.weigh(on);
  for (const t of [off, off, on, off, off]) expect(ear.weigh(t)).toEqual(on);
  for (let i = 0; i < 10; i++) ear.weigh(off);
  expect(ear.weigh(off)).toEqual(off);                             // but a lasting change is taken
});
test('taps set the beat, and the sound keeps it there', () => {
  const ear = new Ear(RATE), sound = clicks({ bpm: 88, offset: 0.3, seconds: 60, rate: RATE }), beat = 60 / 88;
  listen(ear, sound.subarray(0, 2048 * 100));
  ear.follow({ bpm: 89.5, offset: 0.3 + 12 * beat + beat / 2 });    // on the off-beat, a little fast
  const heard = listen(ear, sound.subarray(2048 * 100));
  expect(heard.length).toBeGreaterThan(20);
  for (const h of heard) {
    expect(h).toMatchObject({ bpm: expect.closeTo(88, 0) });
    expect(miss(h, 0.3 + beat / 2, 88)).toBeLessThan(0.08);
  }
});
test('a steady lead of the taps is kept', () => {
  const ear = new Ear(RATE), sound = clicks({ bpm: 88, offset: 0.3, seconds: 30, rate: RATE });
  listen(ear, sound.subarray(0, 2048 * 100));
  ear.follow({ bpm: 88, offset: 0.3 + 12 * (60 / 88) + 0.1 });
  expect(miss(listen(ear, sound.subarray(2048 * 100)).at(-1)!, 0.4, 88)).toBeLessThan(0.08);
});
test('silence is reported, and music after it is found again', () => {
  const heard = listen(new Ear(RATE), join(new Float32Array(8 * RATE), clicks({ bpm: 75, offset: 0, seconds: 20, rate: RATE })));
  expect(heard[0]).toBe('silent');
  expect(heard.at(-1)).toMatchObject({ bpm: expect.closeTo(75, 0) });
});
test('sound without a beat is unclear', () => {
  expect(listen(new Ear(RATE), noise(30 * RATE)).filter((h) => h === 'unclear').length).toBeGreaterThan(8);
});
