/** Wisp, a compact submachine gun: a rounded pod in black and forest green, with a ring to hold in front. Its pieces circle it. */
import * as THREE from 'three';
import { bar, box, type Finish, mid, type P2, place, plate, round, screw, type Shapes, sides, slots, type WeaponDesign } from './kit';

const pod = (): Shapes => [
  ['charcoal', plate(round([[72, 62], [100, 44], [232, 42], [262, 52], [272, 74], [262, 94], [240, 102], [92, 102], [70, 86]], 12), 0.34, 0.055, [round([[112, 80], [178, 80], [172, 92], [106, 92]], 4)])],
  ...Array.from({ length: 9 }, (_, i): [Finish, THREE.BufferGeometry] => ['gun', box(116 + i * 9.4, 39, 120.6 + i * 9.4, 45, 0.20, 0.006)]), ...screw(86, 72, 0.176), ...screw(250, 86, 0.176), ...screw(250, 58, 0.176, 0.014),
];
const shells = (): Shapes => [
  ...sides('forest', (s) => plate(round([[98, 52], [214, 50], [240, 58], [248, 72], [236, 76], [196, 74], [180, 74], [100, 74], [86, 66]], 7), 0.06, 0.022).translate(0, 0, s * 0.190)),
  ...sides('dot', (s) => plate(round([[196, 80], [238, 80], [234, 82.4], [194, 82.4]], 1), 0.014, 0.003).translate(0, 0, s * 0.176)), ...slots([204, 213, 222], 56, 68, 3.6, 5, 0.220), ...sides('steel', (s) => box(112, 60, 150, 61.6, 0.012, 0.003).translate(0, 0, s * 0.221)),
];
const shroud = (): Shapes => [
  ['gun', bar(0.140, 26, 74, 72)], ['steel', bar(0.110, 20, 26, 72, 40, 0.140)], ['dark', bar(0.075, 19.4, 28, 72)],
  ...Array.from({ length: 4 }, (_, k) => Array.from({ length: 8 }, (_, i): [Finish, THREE.BufferGeometry] => ['dark', new THREE.CylinderGeometry(0.030, 0.030, 0.02, 12).translate(0, 0.138, 0).rotateX((i / 8) * Math.PI * 2 + k * 0.39).translate(...mid(34 + k * 10, 34 + k * 10, 72))])).flat(),
];
const core = (): Shapes => {
  const points = Array.from({ length: 260 }, (_, i) => { const t = i / 259, a = t * Math.PI * 22, c = place([104 + t * 78, 86]); return new THREE.Vector3(c.x, c.y + 0.050 * Math.cos(a), 0.050 * Math.sin(a)); });
  return [['steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 520, 0.010, 7)], ['dot', bar(0.026, 100, 186, 86, 20)]];
};
const loop = (): Shapes => {
  const ring: P2[] = round([[80, 98], [152, 98], [162, 118], [158, 146], [142, 160], [110, 160], [90, 142], [78, 116]], 12), hole: P2[] = round([[96, 110], [142, 110], [149, 122], [146, 139], [136, 147], [115, 147], [102, 134], [94, 120]], 9);
  return [['forest', plate(ring, 0.22, 0.045, [hole])], ...sides('steel', (s) => plate(round([[108, 101], [138, 101], [136, 105], [110, 105]], 1.5), 0.02, 0.004).translate(0, 0, s * 0.112))];
};
const grip = (): Shapes => [
  ['charcoal', plate(round([[176, 98], [222, 98], [220, 122], [228, 168], [222, 176], [188, 180], [181, 172], [178, 130]], 6), 0.28, 0.045)], ...Array.from({ length: 6 }, (_, i) => 118 + i * 9).flatMap((y) => sides('dark', (s) => box(188 + (y - 118) * 0.10, y, 214 + (y - 118) * 0.12, y + 3, 0.03, 0.006).translate(0, 0, s * 0.142))),
  ['steel', plate(round([[164, 100], [173, 100], [170, 110], [173, 120], [167, 120], [162, 110]], 2), 0.07, 0.010)],
];
const magazine = (): Shapes => [
  ['gun', plate(round([[188, 110], [212, 110], [222, 212], [196, 214]], 3), 0.20, 0.022)], ...sides('steel', (s) => plate([[203, 178], [206, 178], [209.6, 208], [206.6, 208]], 0.012, 0.003).translate(0, 0, s * 0.102)), ['charcoal', plate(round([[190, 211], [226, 208], [228, 217], [192, 219]], 2.5), 0.25, 0.018)],
];
const stock = (): Shapes => [
  ['gun', plate(round([[256, 56], [326, 48], [338, 56], [340, 132], [330, 142], [316, 132], [314, 118], [324, 114], [322, 66], [258, 72]], 6), 0.12, 0.026)], ['forest', plate(round([[331, 52], [343, 58], [345, 132], [334, 143]], 4), 0.26, 0.035)], ...screw(268, 63, 0.066, 0.020),
];
const sight = (): Shapes => [
  ['charcoal', plate(round([[128, 41], [138, 20], [150, 13], [200, 13], [214, 24], [218, 41]], 8), 0.20, 0.035, [round([[144, 34], [151, 23], [196, 23], [203, 34]], 5)])], ['dot', plate([[147, 33], [152.4, 24.4], [154, 24.4], [149, 33]], 0.11, 0.002)], ['steel', bar(0.018, 176, 190, 11.4, 12)],
];
export const smg: WeaponDesign = {
  id: 'wisp', name: 'Wisp', kind: 'Compact SMG', path: 'orbit',
  sparks: { 4: [-0.2, 0.22, 0.2], 5: [-0.9, 0.35, 0.2], 6: [0, 0.4, 0.25], 7: [0.3, 0.1, 0.2], 8: [0.9, 0.4, 0.1] },
  pieces: [
    { make: pod },
    { make: core, joins: 4, away: [-1.05, -0.5, 0.5], turn: [0, 0.8, 0.5] }, { make: shroud, joins: 5, away: [-0.65, 0.45, 0.3], turn: [2.8, 0.5, 0] },
    { make: shells, joins: 6, wings: 0.75 }, { make: loop, joins: 6, away: [-0.75, -0.62, 0.3], turn: [0.2, 1.4, 0.3] },
    { make: grip, joins: 7, away: [0.35, -0.75, 0.3], turn: [0, 1.2, -0.3] }, { make: sight, joins: 7, away: [-0.15, 0.95, 0.3], turn: [0, 1.6, 0] },
    { make: stock, joins: 8, away: [0.45, 0.42, 0.3], turn: [0, -1.1, 0.2] }, { make: magazine, joins: 8, away: [0.95, -0.80, 0.3], turn: [0, 1.3, -0.4] },
  ],
};
