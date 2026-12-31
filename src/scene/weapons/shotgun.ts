/** Anvil, a shotgun: two thick tubes, a ribbed fore-end and a heavy stock, with bronze. Its pieces are lifted and set down. */
import * as THREE from 'three';
import { bar, box, type Finish, plate, round, screw, type Shapes, sides, slots, type WeaponDesign } from './kit';

const receiver = (): Shapes => [
  ['charcoal', plate(round([[172, 42], [254, 40], [276, 54], [284, 78], [280, 112], [262, 122], [184, 122], [172, 112]], 5), 0.44, 0.05)],
  ...sides('gun', (s) => plate(round([[182, 50], [228, 50], [234, 58], [228, 74], [182, 74]], 3), 0.03, 0.010).translate(0, 0, s * 0.226)), ...sides('bronze', (s) => plate(round([[190, 56], [220, 56], [224, 62], [220, 68], [190, 68]], 2), 0.02, 0.006).translate(0, 0, s * 0.240)),
  ['charcoal', plate(round([[204, 118], [256, 118], [254, 144], [222, 146], [208, 134]], 5), 0.13, 0.016, [round([[213, 122], [247, 122], [246, 137], [225, 138], [216, 131]], 4)])], ['steel', plate([[230, 121], [235, 121], [232, 133], [228.6, 133]], 0.07, 0.008)],
  ...Array.from({ length: 9 }, (_, i): [Finish, THREE.BufferGeometry] => ['dark', box(176 + i * 8.6, 36, 181 + i * 8.6, 42, 0.20, 0.006)]), ...screw(264, 60, 0.226), ...screw(268, 106, 0.226), ...screw(182, 112, 0.226),
];
const barrel = (): Shapes => [['gun', bar(0.128, -2, 200, 62)], ['steel', bar(0.140, 170, 178, 62)], ['dark', bar(0.098, -2.8, 6, 62)]];
const crown = (): Shapes => [
  ['charcoal', bar(0.170, -4, 20, 62)], ['bronze', bar(0.174, 14, 17, 62)],
  ...Array.from({ length: 8 }, (_, i): [Finish, THREE.BufferGeometry] => ['charcoal', new THREE.CylinderGeometry(0.018, 0.036, 0.09, 4).rotateZ(Math.PI / 2).translate(-1.575, 0.150, 0).rotateX((i / 8) * Math.PI * 2).translate(0, (110 - 62) * (3 / 330), 0)]),
];
const shield = (): Shapes => [
  ['charcoal', plate(round([[28, 42], [160, 42], [166, 50], [166, 62], [28, 62], [24, 52]], 3), 0.35, 0.03)], ...slots([38, 54, 70, 86, 102, 118, 134], 47, 57, 8, 3, 0.176),
  ...Array.from({ length: 7 }, (_, i): [Finish, THREE.BufferGeometry] => ['dark', box(42 + i * 16, 40.4, 50 + i * 16, 43, 0.16, 0.004)]), ['bronze', plate([[30, 43], [40, 43], [37, 30], [33, 30]], 0.06, 0.010)],
];
const tube = (): Shapes => [['gun', bar(0.112, 16, 186, 96)], ['steel', bar(0.124, 8, 20, 96, 8)], ['bronze', bar(0.115, 28, 31, 96)], ['charcoal', box(20, 66, 28, 98, 0.12, 0.012)]];
const pump = (): Shapes => [
  ['olive', plate(round([[62, 80], [152, 80], [158, 90], [154, 116], [142, 124], [76, 124], [60, 112]], 6), 0.40, 0.060)], ...Array.from({ length: 7 }, (_, i) => 72 + i * 11).flatMap((x) => sides('dark', (s) => plate(round([[x, 88], [x + 4.6, 88], [x + 3.4, 117], [x - 1.2, 117]], 1.5), 0.03, 0.008).translate(0, 0, s * 0.198))),
];
const grip = (): Shapes => [
  ['charcoal', plate(round([[240, 118], [280, 114], [280, 142], [293, 184], [286, 194], [254, 199], [246, 188], [246, 150]], 6), 0.32, 0.055)], ...[142, 151, 160, 169, 178].flatMap((y) => sides('dark', (s) => box(254 + (y - 142) * 0.16, y, 278 + (y - 142) * 0.24, y + 3.4, 0.03, 0.006).translate(0, 0, s * 0.160))),
];
const stock = (): Shapes => [
  ['olive', plate(round([[274, 56], [296, 60], [336, 68], [336, 160], [326, 168], [302, 138], [286, 126], [276, 112]], 6), 0.38, 0.060)], ...sides('charcoal', (s) => plate(round([[290, 74], [326, 80], [326, 122], [300, 112], [290, 100]], 4), 0.03, 0.010).translate(0, 0, s * 0.192)),
  ...slots([298, 306, 314], 86, 106, 3.6, 0, 0.210), ...screw(328, 146, 0.194),
];
const pad = (): Shapes => [['bronze', plate(round([[333, 67], [342, 67], [342, 163], [333, 163]], 1), 0.39, 0.02)], ['dark', plate(round([[342, 66], [351, 72], [352, 156], [342, 164]], 3), 0.40, 0.035)]];
const saddle = (): Shapes => sides('gun', (s) => box(196, 80, 256, 108, 0.04, 0.012).translate(0, 0, s * 0.240)).concat([0, 1, 2, 3, 4].flatMap((i): Shapes => [
  ...sides('olive', (s) => new THREE.CylinderGeometry(0.044, 0.044, 0.20, 18).translate((203 + i * 11.4 - 165) * (3 / 330), (110 - 91) * (3 / 330), s * 0.278)), ...sides('bronze', (s) => new THREE.CylinderGeometry(0.047, 0.047, 0.055, 18).translate((203 + i * 11.4 - 165) * (3 / 330), (110 - 103) * (3 / 330), s * 0.278)),
]));
export const shotgun: WeaponDesign = {
  id: 'anvil', name: 'Anvil', kind: 'Shotgun', path: 'heavy',
  sparks: { 4: [0.1, 0.43, 0.2], 5: [-0.2, 0.12, 0.2], 6: [-0.5, 0.1, 0.25], 7: [0.9, 0.0, 0.2], 8: [-1.5, 0.43, 0.2] },
  pieces: [
    { make: receiver },
    { make: barrel, joins: 4, away: [-0.24, 0.42, 0], turn: [1.2, 0, 0.06] }, { make: tube, joins: 5, away: [-0.16, -0.46, 0.1], turn: [1.2, 0, -0.08] },
    { make: shield, joins: 6, away: [-0.12, 0.98, 0.1], turn: [0.3, 0.1, 0.05] }, { make: pump, joins: 6, away: [-0.10, -0.86, 0.15], turn: [0.4, 0.2, 0.08] },
    { make: grip, joins: 7, away: [0.10, -0.62, 0.1], turn: [0, 0.4, 0.20] }, { make: stock, joins: 7, away: [0.24, 0.30, 0], turn: [0, -0.35, -0.20] },
    { make: crown, joins: 8, away: [-0.22, 0.10, 0.1], turn: [2.4, 0, 0] }, { make: saddle, joins: 8, wings: 0.70 }, { make: pad, joins: 8, away: [0.32, 0.62, 0], turn: [0, 0.8, -0.3] },
  ],
};
