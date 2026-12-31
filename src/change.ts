/** Changing the weapon: the old one turns to butterflies, and they become the pieces of the new one, which then come together. */
import { frameAt, LOOP_BEATS, type Frame } from './timeline';

const OUT = 0.9, STAY = 0.15, IN = 1.5, SETTLE = 2.2;                 // seconds
/** the new pieces appear on a beat from here on; the first two join on beat 4 */
const START = 1.5;
const ease = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, k: number) => a * (1 - k) + b * k;
const wrap = (beat: number) => ((beat % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS;

export class Change {
  /** whole beats added to the clock, so the loop can jump and stay in time */
  private shift = 0;
  private before = 0;
  private phase: 'still' | 'out' | 'in' = 'still';
  private since = 0;
  private from = 0;
  private dissolved = 0;
  private entering = false;
  /** the loop has yet to jump to where the pieces are afloat */
  private arriving = false;
  /** brought in without an old one leaving; `held` is the last picture, if a change was still going on */
  private soft = false;
  private held: Frame | null = null;
  private last: Frame | null = null;
  private wanted: number;
  constructor(public weapon: number) { this.wanted = weapon; }

  ask(weapon: number, now: number): void {
    if (weapon === this.wanted) return;
    this.wanted = weapon;
    if (this.phase === 'out') return;                 // already leaving: only the goal is new
    this.phase = 'out';
    this.soft = false;
    this.since = now;
    this.from = this.dissolved;
  }
  /** changes at once, for those who asked for less motion */
  set(weapon: number): void { this.weapon = this.wanted = weapon; }

  /** The weapon comes in, in pieces, while none is seen: nothing has to leave first. */
  enter(now: number, weapon = this.wanted): void {
    this.held = this.phase === 'still' ? null : this.last;
    this.weapon = this.wanted = weapon;
    this.soft = this.arriving = true;
    this.phase = 'in';
    this.since = now;
  }

  /** The picture at this moment. `weapon` says which one it shows. */
  frame(now: number, position: number): Frame {
    const t = now - this.since;
    if (this.phase === 'out' && t >= OUT + STAY) {
      this.weapon = this.wanted;
      this.held = null;
      this.arriving = true;
      this.phase = 'in';
      this.since = now;
      return this.frame(now, position);
    }
    if (this.arriving) {
      this.arriving = false;
      this.before = this.shift;
      this.shift += Math.ceil(START - wrap(position + this.shift));
      this.entering = true;
    }
    const beat = wrap(position + this.shift);
    if (this.entering && beat > 3.2) this.entering = false;
    const f = frameAt(beat, this.entering);
    if (this.phase === 'out') f.dissolve = Math.max(f.dissolve, mix(this.from, 1, ease(t / OUT)));
    if (this.phase === 'in') {
      // the camera and the lights go over to their new places without a jump
      const old = this.held ?? frameAt(position + this.before), k = ease(t / SETTLE);
      f.dissolve = Math.max(f.dissolve, (this.soft ? old.dissolve : 1) * (1 - ease(t / IN)));
      for (const key of ['azimuth', 'elevation', 'distance'] as const) f.camera[key] = mix(old.camera[key], f.camera[key], k);
      for (const key of ['sky', 'tent', 'bloom'] as const) f[key] = mix(old[key], f[key], k);
      const near = ease(t / IN);
      for (const i of [0, 1, 2]) {
        f.pistol.position[i] = mix(old.pistol.position[i], f.pistol.position[i], near);
        f.pistol.rotation[i] = mix(old.pistol.rotation[i], f.pistol.rotation[i], near);
      }
      if (!this.held && f.wave === 0) f.wave = old.wave;
      if (!this.held && f.star === 0) f.star = old.star;
      if (t > SETTLE && (this.held || (old.wave === 0 && old.star === 0))) this.phase = 'still';
    }
    this.dissolved = f.dissolve;
    return (this.last = f);
  }
}
