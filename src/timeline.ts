/** The loop: 18 beats, described as pure functions of the position in it. */
export const LOOP_BEATS = 18;

export type Vec3 = [number, number, number];
export type PartName = 'slide' | 'barrel' | 'spring' | 'frame' | 'magazine';

/** smaller pieces that float in by themselves */
export type ModuleName = 'muzzle' | 'hand' | 'plates' | 'beam' | 'optic' | 'rest';

export interface Frame {
  /** center of the pistol; the sand is at y = 0. Rotation in radians. */
  pistol: { position: Vec3; rotation: Vec3 };
  /** offset of each part from its assembled place */
  parts: Record<PartName, Vec3>;
  /** how far each smaller piece has drifted from its place: 0 joined, 1 floating free */
  adrift: Record<ModuleName, number>;
  /** 0 solid, 1 all butterflies */
  dissolve: number;
  /** progress of the impact sand, unseen at 0 and at 1 */
  splash: number;
  /** the push of the beat: jumps up on each beat and dies away; about 1 when something clicks in */
  pulse: number;
  /** how hard the current beat pushes, and how much of it has passed */
  push: number;
  passed: number;
  /** sparks from the last click: where on the pistol, and how far along, unseen at 0 and at 1 */
  spark: { at: Vec3; progress: number };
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
/** where sparks fly; the sight, on 7, joins without a click but not without a sparkle */
const JOINTS: Record<number, Vec3> = { 4: [-1.2, 1.44, 0.15], 5: [-0.3, 1.25, 0.25], 6: [0.2, 0.22, 0.15], 7: [0, 0.68, 0.1], 8: [1.25, -0.1, 0.1] };
/** the beat on which each smaller piece joins. They leave together, gently, and take their time coming home */
const JOINS: Record<ModuleName, number> = { muzzle: 4, hand: 4, plates: 5, beam: 6, optic: 7, rest: 8 };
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

export function frameAt(beat: number): Frame {
  const b = ((beat % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS;
  const turn = (2 * Math.PI * b) / LOOP_BEATS;

  // up from the sand, hovering, then hanging and falling again across the seam
  const lift = ease(0.4, 2.1, b), hang = ease(12.4, 14.6, b);
  const fall = clamp(((b < 9 ? b + LOOP_BEATS : b) - DROP) / (LOOP_BEATS + IMPACT - DROP)) ** 2;
  const early = mix(REST_Y, HOVER_Y, lift);
  const late = mix(HOVER_Y, HANG_Y, hang);
  const y = b < IMPACT ? mix(HANG_Y, REST_Y, fall) : b < 9 ? early : mix(late, REST_Y, fall);
  const tilt = b < 9 ? mix(TILT, 0, lift) : mix(0, TILT, hang);
  const glide = ease(8.8, 10.4, b) * (1 - ease(11, 13.4, b));

  // every beat has its move: 1 magazine out, 2 slide up, 3 all apart, 4 barrel, 5 spring, 6 slide, 7 magazine halfway, 8 in
  const drop = burst(1, 1.7, b), open = burst(2, 2.7, b);
  const lock = snap(5.4, 6, b), away = drop * (1 - 0.5 * snap(6.5, 7, b)) * (1 - snap(7.45, 8, b));
  const slide = mix3(HOME, APART.slide, open * (1 - lock));
  const riding = (from: Vec3, on: number): Vec3 => (b < on ? mix3(mix3(HOME, from, open), slide, snap(on - 0.55, on, b)) : [...slide]);
  const last = Object.keys(JOINTS).map(Number).find((s) => s <= b && b < s + 0.9);
  const adrift = Object.fromEntries(Object.entries(JOINS).map(([name, on], i) => [name, ease(1.1 + 0.12 * i, 2.9 + 0.12 * i, b) * (1 - ease(on - 1.7, on, b))])) as Record<ModuleName, number>;

  return {
    pistol: { position: [0, y + 0.05 * Math.sin(turn * 4) * lift * (1 - hang), 0], rotation: [0, 0.16 * Math.sin(turn * 2) * lift * (1 - hang), tilt] },
    parts: {
      slide, barrel: riding(APART.barrel, 4), spring: riding(APART.spring, 5),
      frame: [...HOME], magazine: mix3(HOME, APART.magazine, away),
    },
    adrift,
    dissolve: ease(11, 13.2, b) * (1 - ease(13.6, 16, b)),
    splash: b > IMPACT && b < 3 ? (b - IMPACT) / (3 - IMPACT) : 0,
    pulse: pulseAt(b),
    push: pushOf(Math.floor(b)),
    passed: b % 1,
    spark: { at: last === undefined ? [...HOME] : [...JOINTS[last]], progress: last === undefined ? 0 : (b - last) / 0.9 },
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
