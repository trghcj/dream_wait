/** A fictional pistol made of five display shapes. The outlines are drawn in a 330 x 235 box, muzzle on the left. */
import * as THREE from 'three';
import type { Frame, PartName } from '../timeline';
import { NOISE } from './glsl';

const UNIT = 3 / 330;                                   // the pistol is 3 units long
type P2 = [number, number];
const place = ([x, y]: P2) => new THREE.Vector2((x - 165) * UNIT, (110 - y) * UNIT);

/**
 * When each spot turns to butterflies, 0-0.6: from the grip toward the muzzle, with a ragged edge.
 * The solid parts and the swarm share it, so one takes over exactly where the other ends.
 */
export const ERODE = /* glsl */ `
${NOISE}
float erodeAt(vec3 p) { return clamp(.27 - p.x * .15 + (noise3(p * 5.) - .5) * .20 + (noise3(p * 19.) - .5) * .12, .02, .6); }
`;

/** The way of a grain or a butterfly: from its place on the pistol into a slow whirl, and back. Needs uPose and uTurn. */
export const WHIRL = /* glsl */ `
${ERODE}
vec3 whirlAt(vec3 spot, vec4 dice, float k) {
  vec3 home = (uPose * vec4(spot, 1.)).xyz;
  // everything scales with k, so each one leaves from and returns to its place
  float r = .30 + 2.5 * dice.x, spread = dice.z + fract(dice.z * 57.3) + fract(dice.w * 91.7) - 1.5;
  float a = 2.0944 * floor(dice.y * 3.) + (fract(dice.y * 3.) - .5) * (.5 + .9 * dice.w) - r * 1.5 + uTurn * 5.;
  vec3 whirl = vec3(uPose[3].x + r * cos(a), uPose[3].y - .15 + spread * (.70 + .75 * dice.w) + .42 * r * sin(a + .6) * .8, r * sin(a));
  vec3 p = mix(home, whirl, k * k * (.80 + .20 * dice.w));
  p.y += .7 * sin(3.1416 * k) * dice.w;
  p.x += .5 * sin(3.1416 * k) * (dice.x - .3);
  return p;
}
`;

const uDissolve = { value: 0 }, uFlash = { value: 0 };

/** `camo` paints plum, rose and pale lilac patches over the color */
function material(color: number, metalness: number, roughness: number, worn: number, camo = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDissolve = uDissolve;
    s.uniforms.uFlash = uFlash;
    s.uniforms.uWorn = { value: worn };
    s.uniforms.uCamo = { value: camo };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vFlat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vFlat = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSpot, vFlat; uniform float uDissolve, uWorn, uFlash, uCamo;\n${ERODE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float left = erodeAt(vSpot) - uDissolve;
        if (uDissolve > 0. && left < 0.) discard;
        vec3 cut = vSpot * vec3(2.6, 3.4, 2.) + .35 * noise3(vSpot * 9.);
        float one = noise3(cut + 4.), two = noise3(cut * 1.25 + 31.), three = noise3(cut * 1.5 + 77.);
        vec3 patches = mix(diffuseColor.rgb, vec3(.070, .036, .135), smoothstep(.52, .54, one));
        patches = mix(patches, vec3(.440, .130, .235), smoothstep(.60, .62, two));
        patches = mix(patches, vec3(.560, .440, .640), smoothstep(.67, .69, three));
        diffuseColor.rgb = mix(diffuseColor.rgb, patches, uCamo);
        float side = abs(normalize(vFlat).z);
        float edge = smoothstep(.10, .30, side) * smoothstep(.97, .80, side);
        float rub = edge * smoothstep(.34, .72, noise3(vSpot * 7.) * .65 + noise3(vSpot * 41.) * .35 + .1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .66, .76), rub * uWorn);
        diffuseColor.rgb *= .90 + .2 * noise3(vSpot * 60.);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (noise3(vSpot * vec3(9., 30., 9.)) - .5) * .16 - rub * .15, .08, 1.);`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.25, .55, 1.3) * uFlash * (.05 + .75 * edge);
        if (uDissolve > 0.) totalEmissiveRadiance += vec3(1.3, .50, 1.5) * smoothstep(.05, 0., left);`);
  };
  return m;
}

const MATERIALS = {
  gun: material(0x4a4470, 0.78, 0.40, 0.85),
  dark: material(0x150f22, 0.55, 0.62, 0.25),
  olive: material(0x9a7fb8, 0.05, 0.60, 0.22, 1),
  oliveDark: material(0x6b5088, 0.03, 0.74, 0.1, 0.8),
  steel: material(0xdcc3cf, 0.95, 0.26, 0.4),
  dot: material(0xffc4e4, 0, 0.5, 0),
};
type Finish = keyof typeof MATERIALS;

/** A flat outline given thickness, centered on z, with small beveled edges. */
function plate(outline: P2[], thickness: number, bevel = 0.02, holes: P2[][] = []): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(place));
  shape.holes.push(...holes.map((h) => new THREE.Path(h.map(place))));
  const depth = thickness - 2 * bevel;
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 })
    .translate(0, 0, -depth / 2);
}
const box = (x0: number, y0: number, x1: number, y1: number, thickness: number, bevel = 0.012, slant = 0) =>
  plate([[x0 + slant, y0], [x1 + slant, y0], [x1, y1], [x0, y1]], thickness, bevel);
const both = (make: (side: number) => THREE.BufferGeometry) => [make(1), make(-1)];

/** Rounds the corners of an outline. */
function round(points: P2[], r: number): P2[] {
  return points.flatMap((p, i) => {
    const a = points[(i + points.length - 1) % points.length], c = points[(i + 1) % points.length];
    const toward = (q: P2): P2 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, l * 0.45) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const s = toward(a), e = toward(c);
    return [0, 0.25, 0.5, 0.75, 1].map((t): P2 => [0, 1].map((n) => (1 - t) ** 2 * s[n] + 2 * t * (1 - t) * p[n] + t * t * e[n]) as P2);
  });
}

function slide(): [Finish, THREE.BufferGeometry][] {
  const outline = round([[2, 6], [287, 6], [301, 15], [301, 45], [0, 45], [0, 12]], 4);
  const grooves = [...[24, 32, 40, 48], ...[240, 248, 256, 264, 272, 280]].map((x): P2[] => [[x + 3, 13], [x + 6.5, 13], [x + 1.5, 40], [x - 2, 40]]);
  // the ejection port opens to the top as well, so the outer plates are notched there
  const notched = (o: P2[]): P2[] => {
    const at = o.findIndex((p) => p[0] > 200 && p[1] <= 6.5);
    return [...o.slice(0, at), [139, 6], [139, 25], [197, 25], [197, 6], ...o.slice(at)];
  };
  return [
    ['dark', plate([[4, 8], [286, 8], [298, 16], [298, 43], [3, 43]], 0.34, 0.01)],
    ...both((s) => plate(notched(outline), 0.07, 0.014, grooves).translate(0, 0, s * 0.185)).map((g): [Finish, THREE.BufferGeometry] => ['gun', g]),
    ['gun', box(8, 5, 139, 12, 0.33, 0.01)], ['gun', box(197, 5, 286, 12, 0.33, 0.01)],
    ...both((s) => box(58, 33, 230, 35, 0.012, 0.003).translate(0, 0, s * 0.221)).map((g): [Finish, THREE.BufferGeometry] => ['dark', g]),
    ['dark', plate([[15, -3], [22, -3], [27, 7], [13, 7]], 0.07, 0.008)],
    ['dot', box(21, -1, 23, 2, 0.03, 0.003)],
    ...both((s) => plate([[268, -5], [284, -5], [288, 7], [262, 7]], 0.11, 0.01).translate(0, 0, s * 0.085)).map((g): [Finish, THREE.BufferGeometry] => ['dark', g]),
    ...both((s) => box(283.2, -2.5, 285, 1, 0.035, 0.003).translate(0, 0, s * 0.085)).map((g): [Finish, THREE.BufferGeometry] => ['dot', g]),
  ];
}

function barrel(): [Finish, THREE.BufferGeometry][] {
  const tube = (r: number, x0: number, x1: number) => new THREE.CylinderGeometry(r, r, (x1 - x0) * UNIT, 40).rotateZ(Math.PI / 2).translate(...mid(x0, x1, 22));
  return [
    ['steel', tube(0.105, -3, 146)], ['dark', tube(0.066, -3.6, 4)],
    ['steel', new THREE.TorusGeometry(0.088, 0.018, 12, 40).rotateY(Math.PI / 2).translate(...mid(-3, -3, 22))],
    ['steel', box(141, 7, 195, 35, 0.375, 0.02)],
  ];
}
const mid = (x0: number, x1: number, y: number): [number, number, number] => { const p = place([(x0 + x1) / 2, y]); return [p.x, p.y, 0]; };

function spring(): [Finish, THREE.BufferGeometry][] {
  const points = Array.from({ length: 420 }, (_, i) => {
    const t = i / 419, a = t * Math.PI * 2 * 17, c = place([24 + t * 116, 57]);
    return new THREE.Vector3(c.x, c.y + 0.062 * Math.cos(a), 0.062 * Math.sin(a));
  });
  const rod = new THREE.CylinderGeometry(0.03, 0.03, 128 * UNIT, 20).rotateZ(Math.PI / 2).translate(...mid(18, 146, 57));
  return [['steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 840, 0.012, 7)], ['dark', rod]];
}

function frame(): [Finish, THREE.BufferGeometry][] {
  const outline = round([[18, 47], [299, 47], [312, 53], [304, 66], [298, 80], [310, 120], [323, 203], [250, 218], [238, 160], [227, 123], [152, 123], [134, 107], [129, 77], [28, 77], [18, 67]], 6);
  const guard = round([[140, 80], [212, 80], [221, 113], [156, 113], [144, 102]], 7);
  const rail = [40, 54, 68, 82, 96].map((x): P2[] => [[x, 70], [x + 7, 70], [x + 7, 74.5], [x, 74.5]]);
  const grip: P2[] = round([[232, 106], [290, 100], [299, 128], [313, 196], [256, 208], [247, 160]], 5);
  const bumps: [Finish, THREE.BufferGeometry][] = [];
  for (let row = 0; row < 11; row++) for (let i = 0; i < 6; i++) {
    const y = 112 + row * 8.4, x = 239 + (y - 106) * 0.2 + i * 9.4 + (row % 2) * 4;
    if (x < 292 + (y - 106) * 0.2) for (const s of [1, -1]) bumps.push(['oliveDark', new THREE.OctahedronGeometry(0.030, 0).scale(1, 1, 0.55).translate(place([x, y]).x, place([x, y]).y, s * 0.232)]);
  }
  return [
    ['olive', plate(outline, 0.36, 0.03, [guard])],
    ...both((s) => plate(grip, 0.05, 0.014).translate(0, 0, s * 0.200)).map((g): [Finish, THREE.BufferGeometry] => ['olive', g]),
    ...bumps,
    ...rail.flatMap((r) => both((s) => plate(r, 0.03, 0.004).translate(0, 0, s * 0.172)).map((g): [Finish, THREE.BufferGeometry] => ['oliveDark', g])),
    ['dark', plate(round([[181, 74], [194, 74], [189, 88], [193, 106], [186, 107], [180, 90]], 3), 0.11, 0.014)],
    ...both((s) => plate(round([[204, 52], [241, 52], [237, 60], [204, 60]], 2), 0.05, 0.01).translate(0, 0, s * 0.185)).map((g): [Finish, THREE.BufferGeometry] => ['dark', g]),
    ...[[150, 61, 0.034], [262, 66, 0.04], [226, 80, 0.026]].flatMap(([x, y, r]) => both((s) => new THREE.CylinderGeometry(r, r, 0.03, 24).rotateX(Math.PI / 2).translate(...mid(x, x, y)).translate(0, 0, s * 0.176)).map((g): [Finish, THREE.BufferGeometry] => ['dark', g])),
    ['oliveDark', plate(round([[212, 96], [222, 93], [229, 112], [219, 116]], 3), 0.40, 0.02)],
  ];
}

function magazine(): [Finish, THREE.BufferGeometry][] {
  const lean = (y: number) => (y - 96) * 0.2;
  const windows = [0, 1, 2, 3].flatMap((i) => { const y = 126 + i * 19; return both((s) => plate(round([[258 + lean(y), y], [268 + lean(y), y - 2], [270 + lean(y), y + 4], [260 + lean(y), y + 6]], 2), 0.012, 0.003).translate(0, 0, s * 0.137)); });
  return [
    ['gun', plate(round([[240, 98], [284, 89], [309, 205], [259, 216]], 4), 0.27, 0.025)],
    ...windows.map((g): [Finish, THREE.BufferGeometry] => ['dark', g]),
    ['dark', plate(round([[245, 217], [325, 201], [330, 213], [249, 230]], 4), 0.44, 0.03)],
  ];
}

/** Only the harder beats flash: 0 for a gentle one, 1 for a click. */
export const flash = (f: Frame) => Math.max(0, f.pulse - 0.42) / 0.58;

export interface Piece { part: PartName; finish: Finish; mesh: THREE.Mesh }

export function createPistol() {
  const group = new THREE.Group(), pieces: Piece[] = [];
  const parts = {} as Record<PartName, THREE.Group>;
  for (const [part, make] of Object.entries({ slide, barrel, spring, frame, magazine }) as [PartName, () => [Finish, THREE.BufferGeometry][]][]) {
    parts[part] = new THREE.Group();
    for (const [finish, geometry] of make()) {
      const mesh = new THREE.Mesh(geometry, MATERIALS[finish]);
      parts[part].add(mesh);
      pieces.push({ part, finish, mesh });
    }
    group.add(parts[part]);
  }
  return {
    group, pieces,
    update(f: Frame) {
      group.position.set(...f.pistol.position);
      group.rotation.set(...f.pistol.rotation);
      for (const p of Object.keys(parts) as PartName[]) parts[p].position.set(...f.parts[p]);
      group.scale.setScalar(1 + 0.022 * f.pulse);
      uDissolve.value = f.dissolve;
      uFlash.value = flash(f);
      group.visible = f.dissolve < 0.62;
      group.updateMatrixWorld();
    },
    dispose() { for (const p of pieces) p.mesh.geometry.dispose(); },
  };
}
