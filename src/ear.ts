/** Follows the beat of sound as it arrives, without letting single odd guesses through. */
import { beatsApart, detectTempo, type Tempo } from './tempo';

export type Heard = Tempo | 'silent' | 'unclear';

/** seconds of sound looked at, before the first look, and between looks */
const WINDOW = 15, FIRST = 5, EVERY = 2;
const QUIET = 0.0005;
/** how fast old looks lose weight, the weight a beat needs at first, and how clearly another must win */
const FADE = 0.85, ENOUGH = 1.5, CLEARLY = 1.25;

const near = (a: number, b: number) => Math.abs(a / b - 1) < 0.04;

export class Ear {
  private readonly kept: Float32Array;
  private filled = 0;
  private total = 0;                     // samples heard so far
  private next: number;
  private guesses: { tempo: Tempo; weight: number }[] = [];
  private now: { tempo: Tempo; weight: number } | null = null;     // the guess that is followed
  private tapped: Tempo | null = null;
  private lead: number | null = null;    // seconds from the beat in the sound to the taps

  constructor(private readonly rate: number) {
    this.kept = new Float32Array(WINDOW * rate);
    this.next = FIRST * rate;
  }

  /** Taps say which beat to follow; from then on the sound only keeps it in place. */
  follow(tapped: Tempo): void {
    this.tapped = tapped;
    this.lead = null;
    this.next = this.total;              // look at once
  }

  /** Takes the next piece of sound; now and then says what it makes of it. Offsets count from the first sample. */
  hear(sound: Float32Array): Heard | null {
    const { kept } = this, over = this.filled + sound.length - kept.length;
    if (over > 0) {
      kept.copyWithin(0, over, this.filled);
      this.filled -= over;
    }
    kept.set(sound, this.filled);
    this.filled += sound.length;
    this.total += sound.length;
    if (this.total < this.next) return null;
    this.next = this.total + EVERY * this.rate;

    let peak = 0;
    for (let i = Math.max(0, this.filled - EVERY * this.rate); i < this.filled; i++) peak = Math.max(peak, Math.abs(kept[i]));
    if (peak < QUIET) {
      this.filled = 0;                   // what follows may be another song
      this.next = this.total + FIRST * this.rate;
      this.guesses = [];
      this.now = this.tapped = null;
      return 'silent';
    }
    const from = (this.total - this.filled) / this.rate, all = kept.subarray(0, this.filled);
    if (this.tapped) return this.keep(all, from, this.tapped);
    const found = detectTempo(all, this.rate);
    if (found) this.weigh({ ...found, offset: found.offset + from });
    if (this.now) return this.now.tempo;
    return found && this.total < 2 * FIRST * this.rate ? null : 'unclear';
  }

  private keep(sound: Float32Array, from: number, tapped: Tempo): Tempo | null {
    const found = detectTempo(sound, this.rate, { bpm: tapped.bpm, offset: tapped.offset - from });
    if (!found) return null;
    const beat = { bpm: found.bpm, offset: found.offset + from };
    this.lead ??= (beatsApart(beat, tapped) * 60) / beat.bpm;
    this.tapped = beat;
    return { bpm: beat.bpm, offset: beat.offset + this.lead };
  }

  /** Every look is a vote for a beat. The one that is followed changes only when another clearly wins. */
  weigh(found: Tempo): Tempo | null {
    for (const g of this.guesses) g.weight *= FADE;
    this.guesses = this.guesses.filter((g) => g === this.now || g.weight > 0.3).sort((a, b) => b.weight - a.weight);
    let voted = null;
    for (const g of this.guesses) {
      const heard = this.alike(found, g.tempo);
      if (!heard) continue;
      g.tempo = heard;                   // small corrections are taken at once
      g.weight++;
      voted = g;
      break;
    }
    if (!voted) this.guesses.push((voted = { tempo: found, weight: 1 }));
    if (voted.weight > (this.now ? CLEARLY * this.now.weight : ENOUGH)) this.now = voted;
    return this.now && this.now.tempo;
  }

  /** `found` as a correction of `known`, or null when it is another beat. */
  private alike(found: Tempo, known: Tempo): Tempo | null {
    // near 66 and 132 the same music can be counted at half or double speed
    const times = near(found.bpm, 2 * known.bpm) ? 0.5 : near(2 * found.bpm, known.bpm) ? 2 : 1;
    const heard = { bpm: found.bpm * times, offset: found.offset };
    // offsets lie seconds apart, so a tiny difference in tempo adds up: only a clear miss counts
    const fits = () => near(heard.bpm, known.bpm) && Math.abs(beatsApart(heard, known)) < 0.3;
    if (times === 0.5 && !fits()) heard.offset += 60 / found.bpm;      // the other half of the beats
    return fits() ? heard : null;
  }
}
