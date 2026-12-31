/** The loop: 18 beats, described as pure functions of the position in it. */
export const LOOP_BEATS = 18;

export type Vec3 = [number, number, number];
export type PartName = 'slide' | 'barrel' | 'spring' | 'frame' | 'magazine';

export interface Frame {
  /** 0 to 18 */
  beat: number;
  /** a newly chosen weapon is on its way in: its pieces are afloat from the start */
  entering: boolean;
  /** center of the pistol; the sand is at y = 0. Rotation in radians. */
  pistol: { position: Vec3; rotation: Vec3 };
  /** offset of each part from its assembled place */
  parts: Record<PartName, Vec3>;
  /** 0 solid, 1 all butterflies */
  dissolve: number;
  /** progress of the impact sand, unseen at 0 and at 1 */
  splash: number;
  /** the push of the beat: jumps up on each beat and dies away; about 1 when something clicks in */
  pulse: number;
  /** how hard the current beat pushes, and how much of it has passed */
  push: number;
  passed: number;
  /** sparks from the last click: the beat it fell on, and how far along, unseen at 0 and at 1 */
  spark: { beat: number; progress: number };
  /** progress of the blue wave along the shore, unseen at 0 and at 1 */
  wave: number;
  /** how far the flowers are open */
  bloom: number;
  /** progress of the shooting star, unseen at 0 and at 1 */
  star: number;
  sky: number;
  /** the lamp in the tent */
  tent: number;
  camera: { azimuth: number; elevation: number; distance: number };
}

/** beats on which something clicks in */
export const SNAPS = [4, 5, 6, 8];
/** beats with sparks: the clicks, and 7, where something joins more gently */
const SPARKS = [4, 5, 6, 7, 8];
/** how hard each beat pushes; the rest get GENTLE */
const PUSH: Record<number, number> = { 1: 0.7, 2: 0.8, 3: 0.5, 4: 0.9, 5: 0.9, 6: 1, 7: 0.75, 8: 1 };
const GENTLE = 0.42;

const IMPACT = 0.4;
const DROP = 17.2;
const REST_Y = 0.74, HOVER_Y = 2.35, HANG_Y = 3.3;
const TILT = 1.02;                                   // muzzle down

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** starts slowly and arrives hard, for the snaps */
const snap = (a: number, b: number, x: number) => clamp((x - a) / (b - a)) ** 2.5;
/** starts fast and settles, for parts that spring loose on a beat */
const burst = (a: number, b: number, x: number) => 1 - (1 - clamp((x - a) / (b - a))) ** 3;
/** exact at both ends, unlike a + (b - a) * k */
const mix = (a: number, b: number, k: number) => a * (1 - k) + b * k;
const mix3 = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const HOME: Vec3 = [0, 0, 0];
const APART: Record<'slide' | 'barrel' | 'spring' | 'magazine', Vec3> = {
  slide: [0, 0.98, 0], barrel: [0.1, 0.56, 0.25], spring: [0.05, 0.27, 0.25], magazine: [0.24, -1.0, 0],
};

const pushOf = (beat: number) => PUSH[beat % LOOP_BEATS] ?? GENTLE;
function pulseAt(b: number): number {
  const beat = Math.floor(b), part = b - beat;
  const fading = pushOf(beat) * Math.exp(-3.4 * part);
  return mix(fading, pushOf(beat + 1), clamp((part - 0.9) / 0.1) ** 2);     // a short swell, so it peaks on the beat
}

/**
 * How far a piece that joins on beat `joins` has drifted from its place: 0 joined, 1 floating free.
 * They leave together, gently, and take their time coming home. `i` staggers them a little.
 */
export function adrift({ beat, entering }: Pick<Frame, 'beat' | 'entering'>, joins: number, i = 0): number {
  const late = 0.02 * Math.min(i, 10);
  return (entering ? 1 : ease(1.1 + late, 2.8 + late, beat)) * (1 - ease(joins - 1.7, joins, beat));
}

export function frameAt(beat: number, entering = false): Frame {
  const b = ((beat % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS;
  const turn = (2 * Math.PI * b) / LOOP_BEATS;

  // up from the sand, hovering, then hanging and falling again across the seam
  const lift = entering ? Math.max(ease(0.4, 2.1, b), +(b < 9)) : ease(0.4, 2.1, b), hang = ease(12.4, 14.6, b);
  const fall = clamp(((b < 9 ? b + LOOP_BEATS : b) - DROP) / (LOOP_BEATS + IMPACT - DROP)) ** 2;
  const early = mix(REST_Y, HOVER_Y, lift);
  const late = mix(HOVER_Y, HANG_Y, hang);
  const y = b < IMPACT ? mix(HANG_Y, REST_Y, fall) : b < 9 ? early : mix(late, REST_Y, fall);
  const tilt = b < 9 ? mix(TILT, 0, lift) : mix(0, TILT, hang);
  const glide = ease(8.8, 10.4, b) * (1 - ease(11, 13.4, b));

  // every beat has its move: 1 magazine out, 2 slide up, 3 all apart, 4 barrel, 5 spring, 6 slide, 7 magazine halfway, 8 in
  const drop = entering ? 1 : burst(1, 1.7, b), open = entering ? 1 : burst(2, 2.7, b);
  const lock = snap(5.4, 6, b), away = drop * (1 - 0.5 * snap(6.5, 7, b)) * (1 - snap(7.45, 8, b));
  const slide = mix3(HOME, APART.slide, open * (1 - lock));
  const riding = (from: Vec3, on: number): Vec3 => (b < on ? mix3(mix3(HOME, from, open), slide, snap(on - 0.55, on, b)) : [...slide]);
  const last = SPARKS.find((s) => s <= b && b < s + 0.9);

  return {
    beat: b, entering,
    pistol: { position: [0, y + 0.05 * Math.sin(turn * 4) * lift * (1 - hang), 0], rotation: [0, 0.16 * Math.sin(turn * 2) * lift * (1 - hang), tilt] },
    parts: {
      slide, barrel: riding(APART.barrel, 4), spring: riding(APART.spring, 5),
      frame: [...HOME], magazine: mix3(HOME, APART.magazine, away),
    },
    dissolve: ease(11, 13.2, b) * (1 - ease(13.6, 16, b)),
    splash: !entering && b > IMPACT && b < 3 ? (b - IMPACT) / (3 - IMPACT) : 0,
    pulse: pulseAt(b),
    push: pushOf(Math.floor(b)),
    passed: b % 1,
    spark: { beat: last ?? 0, progress: last === undefined ? 0 : (b - last) / 0.9 },
    wave: b > 4 && b < 7 ? (b - 4) / 3 : 0,
    sky: ease(6, 7.2, b) * (1 - ease(11, 14, b)),
    bloom: Math.max(...SNAPS.map((s, i) => (0.4 + 0.2 * i) * burst(s, s + 0.5, b))) * (1 - ease(11.5, 14.5, b)),
    star: b > 8 && b < 9.4 ? (b - 8) / 1.4 : 0,
    tent: ease(8, 8.6, b) * (1 - ease(11.5, 14.5, b)),
    camera: {
      azimuth: 0.1 * Math.sin(turn) - 0.3 * glide,
      elevation: -0.045 - 0.04 * glide,
      distance: 8.4 - 1.3 * glide,
    },
  };
}
