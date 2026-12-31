/** Warden, an assault rifle: olive shell, black shoulder rest, a long sight on a rail. */
import * as THREE from 'three';
import { bar, box, dial, type Finish, mid, type P2, place, plate, round, screw, type Shapes, sides, slanted, slots, type WeaponDesign } from './kit';

/** The upper shell, with a rail along its back. */
function slide(): Shapes {
  const shell = round([[88, 50], [97, 43], [222, 43], [234, 50], [264, 53], [277, 64], [274, 85], [88, 85]], 3);
  return [
    ['dark', plate([[92, 54], [268, 58], [268, 83], [92, 83]], 0.30, 0.01)],
    ['olive', plate(shell, 0.36, 0.03)],
    ['gun', plate(round([[150, 41], [214, 41], [222, 48], [150, 50]], 2), 0.30, 0.014)],
    ['bronze', box(102, 41.4, 214, 42.8, 0.21, 0.003)],
    ...Array.from({ length: 13 }, (_, i): [Finish, THREE.BufferGeometry] => ['dark', box(103 + i * 8.6, 37.4, 108 + i * 8.6, 42, 0.19, 0.006)]),
    ...sides('oliveDark', (s) => plate(round([[160, 54], [208, 54], [212, 60], [206, 79], [156, 79], [156, 60]], 3), 0.03, 0.010).translate(0, 0, s * 0.186)),
    ...slots([164, 171, 178], 63, 74, 3, 4, 0.204),
    ...sides('bronze', (s) => box(188, 57, 203, 58.6, 0.010, 0.002).translate(0, 0, s * 0.203)),
    ...screw(161, 57.5, 0.203, 0.014), ...screw(205, 75, 0.203, 0.014), ...screw(268, 78, 0.186),
  ];
}
/** Plates that lie on both sides of the shell: black in front, olive with vents at the back. */
const plates = (): Shapes => [
  ...sides('gun', (s) => plate(round([[86, 53], [146, 53], [153, 62], [148, 81], [121, 83], [112, 77], [86, 77]], 3), 0.05, 0.016).translate(0, 0, s * 0.206)),
  ...slots([94, 94 + 26], 59, 62, 14, 1, 0.234), ...slots([93, 93 + 26], 68, 71, 14, 1, 0.234),
  ...sides('bronze', (s) => plate(slanted(146.4, 58, 76, 1.5, 1.5), 0.010, 0.002).translate(0, 0, s * 0.233)),
  ...sides('olive', (s) => plate(round([[218, 57], [260, 58], [268, 66], [265, 81], [215, 81]], 3), 0.04, 0.014).translate(0, 0, s * 0.200)),
  ...slots([226, 234, 242], 62, 76, 3.4, 5, 0.222),
];
/** A long sight that also serves as a handle. */
const optic = (): Shapes => [
  ['gun', plate(round([[112, 9], [122, 4], [138, 4], [146, 8], [196, 9], [214, 15], [214, 25], [202, 29], [194, 22], [148, 20], [141, 36], [116, 36], [111, 26]], 3), 0.21, 0.022)],
  ['dark', plate(round([[152, 11], [190, 12], [190, 16], [152, 15]], 1.5), 0.225, 0.006)],
  ['gun', plate(round([[184, 26], [208, 24], [214, 40], [178, 40]], 2), 0.25, 0.018)],
  ['dark', bar(0.075, 212, 222, 19)], ['gun', bar(0.112, 222, 240, 19, 40, 0.088)], ['dot', bar(0.090, 239.6, 240.4, 19)],
  ['dark', bar(0.060, 109, 113, 15)], ['dot', bar(0.048, 108.4, 109.4, 15)],
  ...dial(127, 25, 0.122, 0.072), ...screw(200, 31, 0.134, 0.014), ...screw(134, 9, 0.114, 0.012),
];

/** A dark steel tube. */
const barrel = (): Shapes => [
  ['gun', bar(0.074, 40, 206, 64)], ['steel', bar(0.112, 78, 89, 64)], ['dark', bar(0.120, 72, 78, 64)],
  ...[50, 56, 62].map((x): [Finish, THREE.BufferGeometry] => ['bronze', bar(0.078, x, x + 1.6, 64)]),
  ['steel', box(168, 54, 206, 75, 0.24, 0.02)],
];
/** The heavy sleeve at its end. */
const muzzle = (): Shapes => [
  ['gun', bar(0.128, -8, 40, 64)], ['steel', bar(0.128, 40, 45, 64, 40, 0.090)], ['dark', bar(0.086, -8.6, 2, 64)],
  ['steel', new THREE.TorusGeometry(0.108, 0.021, 12, 40).rotateY(Math.PI / 2).translate(...mid(-8, -8, 64))],
  ['bronze', bar(0.1305, 31, 33, 64)],
  ...[6, 14].flatMap((x) => sides('dark', (s) => plate(round([[x, 58], [x + 4, 58], [x + 4, 70], [x, 70]], 1.8), 0.05, 0.004).translate(0, 0, s * 0.112))),
];

/** A coil around a glowing core, seen through the windows of the body. */
function spring(): Shapes {
  const points = Array.from({ length: 420 }, (_, i) => {
    const t = i / 419, a = t * Math.PI * 2 * 15, c = place([112 + t * 92, 98]);
    return new THREE.Vector3(c.x, c.y + 0.056 * Math.cos(a), 0.056 * Math.sin(a));
  });
  return [['bronze', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 840, 0.011, 7)], ['dot', bar(0.024, 108, 208, 98, 20)], ['dark', bar(0.05, 204, 212, 98, 20)]];
}

/** The body: front, handle, and the arm behind it that holds the magazine. */
function frame(): Shapes {
  const body = round([[84, 87], [276, 87], [287, 100], [300, 152], [304, 182], [268, 187], [254, 150], [244, 123], [112, 123], [100, 113], [84, 111]], 4);
  const windows = [118, 142, 166, 190].map((x) => round(slanted(x, 92, 105, 15, 5), 2));
  const well = round([[258, 122], [277, 119], [289, 165], [270, 168]], 3);
  const grip = round([[166, 120], [211, 120], [207, 136], [217, 161], [228, 192], [223, 199], [195, 204], [187, 197], [177, 161], [168, 138]], 4);
  const cuts = [round([[184, 146], [200, 144], [206, 160], [190, 163]], 2), round([[192, 169], [208, 166], [215, 184], [199, 188]], 2)];
  const guard = round([[116, 120], [174, 120], [178, 150], [152, 150], [126, 137]], 4), inside = round([[127, 125], [166, 125], [170, 143], [154, 143], [133, 132]], 4);
  return [
    ['olive', plate(body, 0.32, 0.026, [...windows, well])],
    ...sides('oliveDark', (s) => plate(round([[216, 91], [268, 91], [277, 102], [280, 114], [252, 117], [246, 112], [216, 112]], 3), 0.04, 0.012).translate(0, 0, s * 0.170)),
    ...slots([225, 233, 241], 96, 107, 3, 4, 0.191), ...sides('bronze', (s) => box(254, 104, 272, 105.6, 0.010, 0.002).translate(0, 0, s * 0.191)),
    ['gun', plate(grip, 0.25, 0.034, cuts)],
    ...cuts.map((c): [Finish, THREE.BufferGeometry] => ['bronze', plate(c, 0.10, 0.006, [round(c.map(([x, y]): P2 => { const m = c.reduce((a, q) => [a[0] + q[0] / c.length, a[1] + q[1] / c.length], [0, 0]); return [m[0] + (x - m[0]) * 0.80, m[1] + (y - m[1]) * 0.80]; }), 0.4)])]),
    ['gun', plate(guard, 0.15, 0.014, [inside])],
    ['dark', plate(round([[156, 122], [166, 122], [163, 130], [165, 139], [159, 139], [155, 130]], 2), 0.07, 0.010)],
    ...[88, 100].map((x): [Finish, THREE.BufferGeometry] => ['dark', box(x, 109, x + 7, 114, 0.20, 0.006)]),
    ...screw(92, 98, 0.166), ...screw(104, 104, 0.166, 0.014), ...screw(294, 172, 0.166), ...screw(264, 178, 0.166), ...screw(178, 128, 0.130, 0.014), ...screw(214, 192, 0.130, 0.014),
  ];
}
/** The angled front grip. */
const hand = (): Shapes => [
  ['gun', plate(round([[88, 112], [122, 112], [123, 126], [110, 138], [94, 180], [77, 175], [88, 140], [86, 126]], 4), 0.19, 0.026, [round([[99, 139], [105, 139], [92, 172], [86, 170]], 2)])],
  ...dial(107, 124, 0.102, 0.085),
];
/** The open shoulder rest. */
const rest = (): Shapes => {
  const hole = round([[307, 90], [327, 90], [327, 146], [319, 151], [312, 139], [303, 104]], 4);
  return [
    ['gun', plate(round([[272, 58], [301, 54], [339, 60], [342, 68], [342, 157], [335, 165], [313, 166], [303, 150], [292, 102], [281, 90], [280, 66]], 4), 0.28, 0.030, [hole])],
    ['bronze', plate(hole, 0.20, 0.004, [round([[309.4, 92.4], [324.6, 92.4], [324.6, 144.6], [319.4, 147.6], [314.2, 138], [305.8, 104.6]], 4)])],
    ['dark', plate(round([[286, 56], [294, 49], [322, 51], [328, 59]], 2), 0.18, 0.014)], ...[298, 305, 312].map((x): [Finish, THREE.BufferGeometry] => ['gun', box(x, 47, x + 3.4, 52, 0.16, 0.006)]),
    ['dark', plate(round([[337, 64], [345, 68], [345, 157], [337, 163]], 3), 0.32, 0.02)],
    ...sides('oliveDark', (s) => plate(round([[288, 63], [332, 67], [332, 82], [300, 82]], 3), 0.03, 0.010).translate(0, 0, s * 0.146)),
    ...sides('bronze', (s) => plate(slanted(312, 70, 79, 1.6, 2), 0.010, 0.002).translate(0, 0, s * 0.163)), ...screw(334, 156, 0.146, 0.016), ...screw(334, 90, 0.146, 0.016),
  ];
};
/** The beam that ties the handle to the arm. */
const beam = (): Shapes => [
  ['olive', plate(round([[188, 199], [226, 195], [264, 182], [303, 178], [306, 190], [272, 197], [238, 211], [226, 218], [190, 218]], 4), 0.34, 0.028)],
  ...slots([198, 207], 206, 212, 5, 0, 0.170), ...screw(230, 203, 0.176, 0.016), ...screw(296, 185, 0.176, 0.016),
  ...sides('bronze', (s) => plate([[238, 199], [262, 190.4], [262.6, 192], [238.6, 200.6]], 0.010, 0.002).translate(0, 0, s * 0.172)),
];

/** A box of dark segments with bronze seams, in line with its way out. */
function magazine(): Shapes {
  const at = (y: number) => (y - 110) * 0.24;
  return [
    ['dark', plate(round([[251, 111], [280, 107], [303, 204], [274, 210]], 3), 0.23, 0.02)],
    ...Array.from({ length: 7 }, (_, i) => 118 + i * 12.4).flatMap((y): Shapes => [
      ...sides('gun', (s) => plate(round([[255 + at(y), y], [278 + at(y), y - 3.2], [280.4 + at(y), y + 6], [257.4 + at(y), y + 9.2]], 1.5), 0.02, 0.006).translate(0, 0, s * 0.115)),
      ...sides('bronze', (s) => plate([[258 + at(y), y + 1.6], [263 + at(y), y + 0.9], [264.4 + at(y), y + 6.2], [259.4 + at(y), y + 6.9]], 0.010, 0.002).translate(0, 0, s * 0.126)),
    ]),
    ['gun', plate(round([[268, 206], [306, 198], [313, 207], [306, 214], [274, 219]], 3), 0.30, 0.025)],
  ];
}

export const rifle: WeaponDesign = {
  id: 'warden', name: 'Warden', kind: 'Assault rifle', path: 'stack',
  sparks: { 4: [-1.2, 1.44, 0.15], 5: [-0.3, 1.25, 0.25], 6: [0.2, 0.22, 0.15], 7: [0, 0.68, 0.1], 8: [1.25, -0.1, 0.1] },
  pieces: [
    { make: slide, ride: 'slide' }, { make: barrel, ride: 'barrel' }, { make: spring, ride: 'spring' }, { make: frame, ride: 'frame' }, { make: magazine, ride: 'magazine' },
    { make: muzzle, ride: 'barrel', joins: 4, away: [-0.42, 0.03, 0.10], turn: [1.5, 0.10, 0.05] },
    { make: hand, ride: 'frame', joins: 4, away: [-0.40, -0.42, 0.25], turn: [0.1, 0.45, -0.38] },
    { make: plates, ride: 'slide', joins: 5, away: [-0.06, -0.02, 0], wings: 0.62 },
    { make: beam, ride: 'frame', joins: 6, away: [-0.28, -0.46, 0.30], turn: [0.2, -0.35, 0.22] },
    { make: optic, ride: 'slide', joins: 7, away: [0.16, 0.34, 0.20], turn: [0.1, 0.30, 0.13] },
    { make: rest, ride: 'frame', joins: 8, away: [0.34, 0.22, 0.10], turn: [0, -0.50, -0.16] },
  ],
};
