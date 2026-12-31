import type { Tempo } from './tempo';

/** Beats since the song's first beat; can be negative and is not wrapped to the loop. */
export function positionAt(songTime: number, tempo: Tempo): number {
  return ((songTime - tempo.offset) * tempo.bpm) / 60;
}

/** Whole beats to add to `next` so that the scene carries on from `previous` without a visible jump. */
export function realign(previous: number, next: number): number {
  return Math.round(previous - next);
}

/** The next scene position when the beat is only estimated: it runs a little faster or slower until it lands on the beat. */
export function chase(shown: number, target: number, beats: number): number {
  const off = target - (shown + beats), near = off - Math.round(off);
  return shown + beats * (1 + Math.min(0.25, Math.max(-0.25, near * 1.5)));
}
