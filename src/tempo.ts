/** Finding the beat: from samples, or from taps. */
import { onsets } from './onsets';

export interface Tempo {
  bpm: number;
  /** a moment, in song seconds, when a beat lands */
  offset: number;
}

const HOPS_PER_SECOND = 100;
const MAX_SECONDS = 90, MIN_SECONDS = 4;
/** how much the sound must repeat itself, compared with a perfect repeat */
const CONFIDENCE = 0.15;

/** Doubles or halves a tempo until the 18-beat loop runs at a comfortable speed. */
export function foldBpm(bpm: number): number {
  while (bpm >= 132) bpm /= 2;
  while (bpm < 66) bpm *= 2;
  return bpm;
}

function repeats(r: Float32Array, lag: number): number {
  if (lag >= r.length) return 0;
  let sum = 0;
  for (let i = 0; i + lag < r.length; i++) sum += r[i] * r[i + lag];
  return sum / (r.length - lag);
}

/** How strongly the rises follow a steady wave of this period, and where its crests are. */
function wave(r: Float32Array, period: number): { power: number; phase: number } {
  const w = (2 * Math.PI) / period;
  // turning a vector step by step is much faster than a sine and cosine for each value
  const turnRe = Math.cos(w), turnIm = Math.sin(w);
  let re = 0, im = 0, c = 1, s = 0;
  for (let i = 0; i < r.length; i++) {
    re += r[i] * c;
    im += r[i] * s;
    const next = c * turnRe - s * turnIm;
    s = s * turnRe + c * turnIm;
    c = next;
  }
  return { power: re * re + im * im, phase: Math.atan2(im, re) / w };
}

/** Beats from `a` to the nearest beat of `b`, between -0.5 and 0.5. */
export function beatsApart(a: Tempo, b: Tempo): number {
  const beats = ((b.offset - a.offset) * a.bpm) / 60;
  return beats - Math.round(beats);
}

/** With a hint, such as from taps, only its tempo is looked for, and the beats nearest to it are taken. */
export function detectTempo(samples: Float32Array, rate: number, hint?: Tempo): Tempo | null {
  const hop = Math.round(rate / HOPS_PER_SECOND), hops = rate / hop;
  if (samples.length < MIN_SECONDS * rate) return null;
  const r = onsets(samples.subarray(0, Math.floor(MAX_SECONDS * rate)), rate, hop);
  const whole = repeats(r, 0);
  if (whole <= 0) return null;

  // A rough period: strong repeats after one to four beats, with a mild preference for everyday tempos.
  // A cross-rhythm repeats well at first, but not all four times.
  const known = new Map<number, number>();
  const at = (l: number) => known.get(l) ?? (known.set(l, repeats(r, l)), known.get(l)!);
  const around = (l: number) => Math.max(at(l - 1), at(l), at(l + 1));
  let lag = 0, best = 0, strength = 0;
  const [fast, slow] = hint ? [hint.bpm * 1.08, hint.bpm / 1.08] : [200, 50];
  for (let l = Math.floor((hops * 60) / fast); l <= Math.ceil((hops * 60) / slow); l++) {
    const once = around(l), octaves = Math.log2((hops * 60) / l / 120);
    const score = (once + around(2 * l) + around(3 * l) + around(4 * l)) * Math.exp(-0.5 * octaves * octaves);
    if (score > best) [best, lag, strength] = [score, l, once];
  }
  if (strength < CONFIDENCE * whole) return null;
  // the search above accepts neighbors, so step to the one that really repeats best before refining
  lag = [lag - 1, lag, lag + 1].reduce((x, y) => (repeats(r, y) > repeats(r, x) ? y : x));

  // The exact period: the wave that fits the whole excerpt best. A small error here would let the
  // scene drift away from the song. The rough period may span two beats, so half of it counts too.
  let period = lag, phase = 0, spacing = lag, power = 0;
  for (let k = -150; k <= 150; k++) {
    const p = lag * (1 + k * 0.0002), one = wave(r, p), two = wave(r, p / 2);
    if (one.power + two.power <= power) continue;
    power = one.power + two.power;
    period = p;
    [phase, spacing] = one.power >= two.power ? [one.phase, p] : [two.phase, p / 2];
  }

  if (hint) {
    const bpm = (hops * 60) / period, one = { bpm, offset: phase / hops }, other = { bpm, offset: (phase + period / 2) / hops };
    return Math.abs(beatsApart(one, hint)) <= Math.abs(beatsApart(other, hint)) ? one : other;
  }
  // several moments can be the beat then: keep the strongest
  const raw = (hops * 60) / period, bpm = foldBpm(raw), step = period * (raw / bpm);
  let offset = phase, comb = -Infinity;
  for (let first = phase; first < phase + step - spacing / 2; first += spacing) {
    let sum = 0;
    for (let i = first; i < r.length; i += step) {
      const at = Math.round(i);
      sum += Math.max(r[at - 1] ?? 0, r[at] ?? 0, r[at + 1] ?? 0);
    }
    if (sum > comb) [comb, offset] = [sum, first];
  }
  return { bpm, offset: offset / hops };
}

/** Four or more taps in time with the song. */
export class TapTempo {
  private taps: number[] = [];

  clear(): void {
    this.taps = [];
  }

  tap(seconds: number): Tempo | null {
    const last = this.taps.at(-1);
    if (last !== undefined && (seconds - last > 2 || seconds <= last)) this.taps = [];
    this.taps = [...this.taps, seconds].slice(-32);
    if (this.taps.length < 4) return null;
    // the straight line that fits all taps best: single early or late ones hardly matter
    const n = this.taps.length, middle = (n - 1) / 2, mean = this.taps.reduce((a, b) => a + b, 0) / n;
    let up = 0, across = 0;
    this.taps.forEach((t, i) => { up += (i - middle) * (t - mean); across += (i - middle) ** 2; });
    const beat = up / across;
    return { bpm: foldBpm(60 / beat), offset: mean + middle * beat };
  }
}
