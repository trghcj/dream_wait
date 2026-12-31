/** Dusk, a pistol: a cut-out titanium slide on a black handle, with a window sight. Its pieces unwind like a flower. */
import * as THREE from 'three';
import { bar, box, type Finish, mid, type P2, place, plate, round, screw, type Shapes, sides, slanted, slots, type WeaponDesign } from './kit';

const slide = (): Shapes => {
  const cuts = [round([[92, 47], [152, 45], [145, 60], [86, 62]], 3), round([[168, 45], [192, 44], [187, 59], [161, 60]], 3)];
  return [
    ['titanium', plate(round([[62, 40], [226, 34], [282, 34], [301, 48], [303, 80], [60, 80], [55, 64]], 4), 0.40, 0.045, cuts)],
    ['charcoal', plate(round([[206, 42], [276, 41], [290, 52], [291, 72], [198, 72]], 3), 0.44, 0.02)],
    ...slots([216, 226, 236, 246, 256, 266], 47, 67, 4, 6, 0.222),
    ...sides('titanium', (s) => plate(round([[66, 68], [188, 68], [184, 75], [64, 75]], 2), 0.02, 0.008).translate(0, 0, s * 0.204)),
    ...sides('dot', (s) => box(100, 71, 134, 72.4, 0.010, 0.002).translate(0, 0, s * 0.216)),
    ['charcoal', plate([[66, 39], [82, 38], [78, 30], [70, 30]], 0.08, 0.010)],
  ];
};
const barrel = (): Shapes => [
  ['steel', bar(0.112, 60, 196, 57)], ['dark', bar(0.070, 58.6, 66, 57)], ['steel', box(150, 46, 198, 72, 0.27, 0.02)],
  ...Array.from({ length: 6 }, (_, i): [Finish, THREE.BufferGeometry] => ['charcoal', bar(0.116, 94 + i * 9, 97 + i * 9, 57)]),
];
const brake = (): Shapes => [
  ['charcoal', plate(round([[20, 46], [52, 37], [60, 44], [60, 82], [30, 88], [16, 74]], 4), 0.40, 0.04)],
  ...slots([26, 36, 46], 48, 74, 4, 3, 0.202), ['dark', bar(0.085, 14.5, 24, 60)], ['titanium', new THREE.TorusGeometry(0.095, 0.014, 10, 32).rotateY(Math.PI / 2).translate(...mid(16.5, 16.5, 60))],
];
const spring = (): Shapes => {
  const points = Array.from({ length: 300 }, (_, i) => { const t = i / 299, a = t * Math.PI * 24, c = place([70 + t * 92, 90]); return new THREE.Vector3(c.x, c.y + 0.052 * Math.cos(a), 0.052 * Math.sin(a)); });
  return [['steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 600, 0.011, 7)], ['dark', bar(0.028, 66, 168, 90, 20)]];
};
const frame = (): Shapes => {
  const outline = round([[52, 84], [298, 84], [312, 90], [299, 103], [305, 150], [319, 196], [312, 206], [255, 214], [245, 204], [230, 162], [224, 138], [156, 138], [134, 122], [126, 106], [62, 106]], 5);
  const guard = round([[143, 106], [208, 106], [217, 129], [162, 129], [147, 119]], 5);
  const windows = [72, 92].map((x) => round(slanted(x, 88, 97, 13, 4), 1.5));
  return [
    ['charcoal', plate(outline, 0.32, 0.035, [guard, ...windows])],
    ['titanium', plate(round([[176, 104], [188, 104], [183, 114], [187, 126], [180, 126], [174, 114]], 2), 0.08, 0.012)],
    ...sides('titanium', (s) => plate(round([[222, 92], [262, 92], [258, 99], [220, 99]], 2), 0.025, 0.008).translate(0, 0, s * 0.170)),
    ...screw(210, 97, 0.166), ...screw(284, 96, 0.166), ...screw(132, 98, 0.166, 0.016),
  ];
};
const cheeks = (): Shapes => {
  const ribs = Array.from({ length: 8 }, (_, i): P2[] => { const y = 121 + i * 9, x = 244 + (y - 112) * 0.17; return [[x, y], [x + 24, y - 6], [x + 48, y - 3], [x + 48.5, y + 0.6], [x + 24, y - 2.6], [x + 0.6, y + 3.6]]; });
  return [
    ...sides('titanium', (s) => plate(round([[234, 113], [291, 107], [297, 150], [309, 194], [259, 201], [246, 162]], 5), 0.05, 0.018).translate(0, 0, s * 0.180)),
    ...ribs.flatMap((r) => sides('dark', (s) => plate(r, 0.03, 0.006).translate(0, 0, s * 0.206))),
  ];
};
const sight = (): Shapes => [
  ['charcoal', plate(round([[212, 36], [216, 10], [224, 4], [262, 4], [270, 12], [272, 36]], 4), 0.24, 0.024, [round([[223, 28], [226, 13], [258, 13], [261, 28]], 3)])],
  ['dot', plate([[224, 27], [226.6, 14], [228, 14], [225.6, 27]], 0.15, 0.002)], ...screw(218, 32, 0.124, 0.014), ...screw(266, 32, 0.124, 0.014),
];
const lamp = (): Shapes => [
  ['titanium', plate(round([[60, 108], [116, 108], [121, 116], [116, 129], [70, 129], [58, 120]], 4), 0.26, 0.03)], ['dot', bar(0.062, 56.6, 62, 118, 24)], ['dark', bar(0.078, 58.4, 64, 118, 24)], ...slots([82, 90, 98], 113, 123, 3, 3, 0.132),
];
const magazine = (): Shapes => [
  ['steel', plate(round([[250, 104], [284, 100], [310, 204], [270, 211]], 3), 0.20, 0.02)], ['charcoal', plate(round([[256, 211], [319, 201], [324, 212], [259, 221]], 4), 0.36, 0.03)],
  ...[122, 138, 154, 170, 186].flatMap((y) => sides('dark', (s) => new THREE.CylinderGeometry(0.030, 0.030, 0.012, 16).rotateX(Math.PI / 2).translate(...mid(270 + (y - 104) * 0.22, 270 + (y - 104) * 0.22, y)).translate(0, 0, s * 0.100))),
];
export const pistol: WeaponDesign = {
  id: 'dusk', name: 'Dusk', kind: 'Pistol', path: 'spiral',
  sparks: { 4: [-0.6, 0.18, 0.2], 5: [-0.2, 0.5, 0.2], 6: [0.1, 0.24, 0.25], 7: [-1.05, 0.45, 0.2], 8: [1.05, -0.9, 0.1] },
  pieces: [
    { make: frame },
    { make: spring, joins: 4, away: [-0.95, -0.55, 0.2], turn: [0, 0.4, 0.9] }, { make: barrel, joins: 5, away: [-0.75, 0.75, 0.15], turn: [2.4, 0, 0.5] },
    { make: slide, joins: 6, away: [0.10, 0.92, 0], turn: [0, 0.35, -0.16] }, { make: lamp, joins: 6, away: [-0.42, -0.95, 0.2], turn: [0.6, 0.5, -0.7] },
    { make: brake, joins: 7, away: [-0.46, 0.10, 0.2], turn: [1.6, 0.2, 0.3] }, { make: sight, joins: 7, away: [0.62, 0.95, 0.1], turn: [0, 0.9, -0.4] },
    { make: cheeks, joins: 8, wings: 0.62 }, { make: magazine, joins: 8, away: [0.30, -0.78, 0], turn: [0, 0.5, -0.3] },
  ],
};
