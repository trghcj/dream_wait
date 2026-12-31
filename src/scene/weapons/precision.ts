/** Meridian, a precision rifle: long and thin, with a big sight and an open stock. Its pieces slide together in line. */
import * as THREE from 'three';
import { bar, box, dial, type Finish, mid, type P2, plate, round, screw, type Shapes, sides, slanted, slots, type WeaponDesign } from './kit';

const Y = 86;
const receiver = (): Shapes => [
  ['charcoal', plate(round([[126, 75], [246, 73], [258, 82], [262, 98], [256, 110], [180, 110], [172, 102], [126, 101]], 4), 0.28, 0.03)],
  ...sides('sage', (s) => plate(round([[140, 80], [200, 79], [206, 86], [200, 95], [140, 95]], 3), 0.03, 0.010).translate(0, 0, s * 0.146)),
  ...slots([150, 158, 166, 174], 83, 92, 3, 3, 0.164), ['steel', plate(round([[212, 80], [240, 80], [240, 88], [212, 88]], 2), 0.31, 0.010)],
  ['gun', plate(round([[212, 108], [246, 108], [242, 128], [222, 128]], 4), 0.10, 0.012, [round([[219, 111], [239, 111], [236, 123], [225, 123]], 3)])],
  ['dark', plate([[227, 110], [231, 110], [229, 119], [226.6, 119]], 0.05, 0.006)],
  ...Array.from({ length: 13 }, (_, i): [Finish, THREE.BufferGeometry] => ['dark', box(130 + i * 8.6, 70, 135 + i * 8.6, 75, 0.15, 0.005)]), ...screw(133, 97, 0.144, 0.016), ...screw(250, 100, 0.144, 0.016),
  ...sides('bronze', (s) => box(184, 104, 206, 105.4, 0.010, 0.002).translate(0, 0, s * 0.142)),
];
const barrel = (): Shapes => [
  ['gun', bar(0.052, -4, 170, Y, 40, 0.068)], ...[8, 16, 24, 32].map((x): [Finish, THREE.BufferGeometry] => ['steel', bar(0.057, x, x + 1.4, Y)]), ['steel', bar(0.085, 128, 150, Y, 6)],
];
const brake = (): Shapes => [
  ['charcoal', plate(round([[-34, 78], [-26, 73], [-6, 75], [2, 81], [2, 91], [-6, 97], [-26, 99], [-34, 94]], 2.5), 0.20, 0.03, [slanted(-24, 79, 93, 4, 3), slanted(-14, 79, 93, 4, 3)])], ['dark', bar(0.045, -35, -28, Y)], ['bronze', bar(0.066, 2, 4, Y)],
];
const handguard = (): Shapes => {
  const cuts = [0, 1, 2, 3].map((i): P2[] => (i % 2 ? [[58 + i * 17, 79], [74 + i * 17, 79], [66 + i * 17, 93]] : [[58 + i * 17, 95], [74 + i * 17, 95], [66 + i * 17, 81]]));
  return [
    ['olive', plate(round([[40, 78], [48, 73], [132, 71], [138, 78], [136, 98], [122, 106], [54, 101], [42, 94]], 4), 0.24, 0.028, cuts.map((c) => round(c, 2)))],
    ...sides('charcoal', (s) => plate(round([[44, 74.4], [130, 72.4], [130, 76], [44, 77.6]], 1), 0.02, 0.006).translate(0, 0, s * 0.124)), ...screw(47, 90, 0.124, 0.014), ...screw(131, 90, 0.124, 0.014),
  ];
};
const scope = (): Shapes => [
  ['charcoal', bar(0.068, 122, 222, 42)], ['charcoal', bar(0.128, 82, 110, 42)], ['charcoal', bar(0.128, 110, 126, 42, 40, 0.068)], ['charcoal', bar(0.098, 226, 250, 42)], ['charcoal', bar(0.068, 216, 227, 42, 40, 0.098)],
  ['bronze', bar(0.131, 86, 88, 42)], ['dot', bar(0.112, 81.4, 82.4, 42)], ['dot', bar(0.080, 249.6, 250.6, 42)], ...[232, 237, 242].map((x): [Finish, THREE.BufferGeometry] => ['dark', bar(0.101, x, x + 2, 42)]),
  ['gun', box(160, 31, 186, 53, 0.17, 0.02)], ['gun', new THREE.CylinderGeometry(0.075, 0.080, 0.11, 24).translate(...mid(173, 173, 26))], ...dial(173, 42, 0.095, 0.070),
  ...[136, 200].flatMap((x): Shapes => [['gun', plate(round([[x - 3, 32], [x + 13, 32], [x + 16, 72], [x - 6, 72]], 2), 0.15, 0.012)], ...screw(x + 5, 60, 0.080, 0.014)]),
];
const stock = (): Shapes => {
  const thumb = round([[266, 100], [290, 99], [294, 117], [274, 126]], 4), open = round([[308, 104], [338, 100], [338, 144], [326, 143], [306, 120]], 4);
  return [
    ['olive', plate(round([[250, 88], [262, 84], [344, 82], [348, 88], [348, 154], [338, 159], [300, 136], [280, 138], [276, 164], [282, 180], [276, 187], [250, 187], [244, 178], [250, 150], [246, 118]], 5), 0.26, 0.036, [thumb, open])],
    ...sides('charcoal', (s) => plate(round([[252, 144], [272, 142], [270, 162], [275, 179], [251, 180], [256, 160]], 3), 0.03, 0.010).translate(0, 0, s * 0.136)), ...[152, 159, 166, 173].flatMap((y) => sides('dark', (s) => box(256, y, 269, y + 2, 0.02, 0.004).translate(0, 0, s * 0.152))),
    ...screw(300, 92, 0.134, 0.016), ...screw(256, 98, 0.134, 0.016), ...sides('bronze', (s) => box(312, 91, 334, 92.4, 0.010, 0.002).translate(0, 0, s * 0.132)),
  ];
};
const cheek = (): Shapes => [
  ['charcoal', plate(round([[270, 66], [278, 61], [326, 61], [334, 67], [332, 74], [272, 75]], 4), 0.21, 0.035)], ...[284, 316].map((x): [Finish, THREE.BufferGeometry] => ['steel', box(x, 72, x + 5, 86, 0.06, 0.006)]),
];
const pad = (): Shapes => [
  ['dark', plate(round([[345, 80], [355, 83], [358, 100], [357, 150], [352, 158], [345, 158]], 2), 0.28, 0.02)], ...[92, 104, 116, 128, 140].map((y): [Finish, THREE.BufferGeometry] => ['gun', box(355, y, 359.5, y + 5, 0.26, 0.006)]),
];
const legs = (): Shapes => {
  const leg = (s: number) => plate(round([[62, 100], [70, 100], [80, 170], [84, 176], [70, 176], [71, 170]], 1.5), 0.05, 0.010).rotateX(s * 0.10).translate(0, 0, s * 0.12);
  return [...sides('gun', leg), ['charcoal', box(58, 97, 76, 106, 0.30, 0.016)], ...sides('bronze', (s) => plate([[68.4, 128], [74.6, 128], [75.2, 132], [69, 132]], 0.06, 0.004).rotateX(s * 0.10).translate(0, 0, s * 0.12))];
};
const magazine = (): Shapes => [
  ['charcoal', plate(round([[182, 104], [210, 104], [215, 143], [187, 146]], 3), 0.19, 0.02)], ...slots([190, 197, 204], 114, 136, 2.6, -2.4, 0.096), ['gun', plate(round([[184, 144], [218, 140], [220, 147], [186, 151]], 2), 0.23, 0.014)],
];
export const precision: WeaponDesign = {
  id: 'meridian', name: 'Meridian', kind: 'Precision rifle', path: 'line',
  sparks: { 4: [-0.2, 0.22, 0.15], 5: [-0.7, 0.2, 0.2], 6: [0.8, 0.15, 0.2], 7: [0, 0.4, 0.1], 8: [-0.9, 0.1, 0.1] },
  pieces: [
    { make: receiver },
    { make: barrel, joins: 4, away: [-0.10, 0.36, 0.05], turn: [1.8, 0, 0] }, { make: magazine, joins: 4, away: [0.10, -0.62, 0.05], turn: [0, 0.5, 0] },
    { make: handguard, joins: 5, away: [-0.16, -0.34, 0.12], turn: [0.35, 0, 0] }, { make: stock, joins: 6, away: [0.14, -0.40, 0.05], turn: [0, -0.22, 0] },
    { make: cheek, joins: 7, away: [0.12, 0.42, 0.10], turn: [0.3, 0.2, 0] }, { make: scope, joins: 7, away: [0.04, 0.80, 0.08], turn: [0.5, 0, 0] },
    { make: brake, joins: 8, away: [-0.06, 0.62, 0.10], turn: [3.1, 0, 0] }, { make: legs, joins: 8, away: [-0.04, -0.78, 0.12], turn: [0, 0.6, 0] }, { make: pad, joins: 8, away: [0.10, 0.30, 0], turn: [0, 0.5, 0] },
  ],
};
