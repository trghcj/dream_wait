/** Shapes and materials that all weapons are made of. Outlines are drawn in a 330 x 235 box, muzzle on the left. They are display shapes, not models of real ones. */
import * as THREE from 'three';
import type { Vec3 } from '../../timeline';
import { NOISE } from '../glsl';

export const UNIT = 3 / 330;                            // a weapon is about 3 units long
export type P2 = [number, number];
export const place = ([x, y]: P2) => new THREE.Vector2((x - 165) * UNIT, (110 - y) * UNIT);

/**
 * When each spot turns to butterflies, 0-0.6: from the grip toward the muzzle, with a ragged edge.
 * The solid parts and the swarm share it, so one takes over exactly where the other ends.
 */
export const ERODE = /* glsl */ `
${NOISE}
float erodeAt(vec3 p) { return clamp(.27 - p.x * .15 + (noise3(p * 5.) - .5) * .20 + (noise3(p * 19.) - .5) * .12, .02, .6); }
`;

/** shared by all materials: how far the weapon has turned to butterflies, the flash of a click, and the light that runs over it when it is whole; uShown 0 is hidden */
export const shared = { uDissolve: { value: 0 }, uFlash: { value: 0 }, uSweep: { value: 0 }, uShown: { value: 1 } };

/** `camo` lays small square patches of dark green, earth and pale sage over the color */
function material(color: number, metalness: number, roughness: number, worn: number, camo = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.uniforms.uWorn = { value: worn };
    s.uniforms.uCamo = { value: camo };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vFlat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vFlat = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSpot, vFlat; uniform float uDissolve, uWorn, uFlash, uCamo, uSweep, uShown;\n${ERODE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        // fades as a fine grain, so nothing inside shows through
        if (uShown < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= uShown) discard;
        float left = erodeAt(vSpot) - uDissolve;
        if (uDissolve > 0. && left < 0.) discard;
        vec3 cut = (floor(vSpot * 21.) + .5) / 21. * vec3(2.3, 3.2, 1.4);
        float one = noise3(cut + 4.) * .8 + noise3(cut * 3.1) * .2, two = noise3(cut * 1.25 + 31.) * .8 + noise3(cut * 3.3 + 5.) * .2, three = noise3(cut * 1.5 + 77.) * .8 + noise3(cut * 3.7 + 9.) * .2;
        vec3 patches = mix(diffuseColor.rgb, vec3(.022, .032, .020), smoothstep(.52, .54, one));
        patches = mix(patches, vec3(.082, .062, .038), smoothstep(.60, .62, two));
        patches = mix(patches, vec3(.190, .215, .135), smoothstep(.67, .69, three));
        diffuseColor.rgb = mix(diffuseColor.rgb, patches, uCamo);
        float side = abs(normalize(vFlat).z);
        float edge = smoothstep(.10, .30, side) * smoothstep(.97, .80, side);
        float rub = edge * smoothstep(.34, .72, noise3(vSpot * 7.) * .65 + noise3(vSpot * 41.) * .35 + .1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .56, .54), rub * uWorn);
        diffuseColor.rgb *= .90 + .2 * noise3(vSpot * 60.);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (noise3(vSpot * vec3(9., 30., 9.)) - .5) * .16 - rub * .15, .08, 1.);`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.25, .55, 1.3) * uFlash * (.05 + .75 * edge);
        float band = vSpot.x + .35 * vSpot.y - mix(-2.6, 2.6, uSweep);
        totalEmissiveRadiance += vec3(.62, .52, 1.3) * sin(3.1416 * uSweep) * exp(-band * band * 14.) * (.16 + .8 * edge);
        if (uDissolve > 0.) totalEmissiveRadiance += vec3(1.3, .50, 1.5) * smoothstep(.05, 0., left);`);
  };
  return m;
}

export const MATERIALS = {
  gun: material(0x33383c, 0.82, 0.38, 0.80),
  dark: material(0x101214, 0.45, 0.58, 0.25),
  olive: material(0x626b38, 0.16, 0.56, 0.28, 0.62),
  oliveDark: material(0x333a24, 0.08, 0.70, 0.1, 0.5),
  steel: material(0xa9b0b3, 0.95, 0.26, 0.4),
  bronze: material(0xb57f4a, 0.92, 0.32, 0.3),
  titanium: material(0x6f7780, 0.92, 0.34, 0.55),
  charcoal: material(0x23262a, 0.50, 0.50, 0.5),
  forest: material(0x1f3a2b, 0.30, 0.46, 0.35, 0.22),
  sage: material(0x59643f, 0.14, 0.60, 0.3, 0.35),
  dot: material(0xb9ecff, 0, 0.4, 0),
};
export type Finish = keyof typeof MATERIALS;

/** A flat outline given thickness, centered on z, with small beveled edges. */
export function plate(outline: P2[], thickness: number, bevel = 0.02, holes: P2[][] = []): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(place));
  shape.holes.push(...holes.map((h) => new THREE.Path(h.map(place))));
  const depth = thickness - 2 * bevel;
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 })
    .translate(0, 0, -depth / 2);
}
export const box = (x0: number, y0: number, x1: number, y1: number, thickness: number, bevel = 0.012, slant = 0) =>
  plate([[x0 + slant, y0], [x1 + slant, y0], [x1, y1], [x0, y1]], thickness, bevel);
export const both = (make: (side: number) => THREE.BufferGeometry) => [make(1), make(-1)];

/** Rounds the corners of an outline. */
export function round(points: P2[], r: number): P2[] {
  return points.flatMap((p, i) => {
    const a = points[(i + points.length - 1) % points.length], c = points[(i + 1) % points.length];
    const toward = (q: P2): P2 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, l * 0.45) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const s = toward(a), e = toward(c);
    return [0, 0.25, 0.5, 0.75, 1].map((t): P2 => [0, 1].map((n) => (1 - t) ** 2 * s[n] + 2 * t * (1 - t) * p[n] + t * t * e[n]) as P2);
  });
}

export type Shapes = [Finish, THREE.BufferGeometry][];
export const sides = (finish: Finish, make: (side: number) => THREE.BufferGeometry): Shapes => both(make).map((g) => [finish, g]);
export const mid = (x0: number, x1: number, y: number): [number, number, number] => { const p = place([(x0 + x1) / 2, y]); return [p.x, p.y, 0]; };
/** a round or, with few corners, a faceted bar along the length */
export const bar = (r: number, x0: number, x1: number, y: number, corners = 40, end = r) =>
  new THREE.CylinderGeometry(r, end, (x1 - x0) * UNIT, corners).rotateY(Math.PI / corners).rotateZ(Math.PI / 2).translate(...mid(x0, x1, y));
/** the head of a screw */
export const screw = (x: number, y: number, z: number, r = 0.022): Shapes => sides('dark', (s) => new THREE.CylinderGeometry(r, r, 0.022, 6).rotateX(Math.PI / 2).translate(...mid(x, x, y)).translate(0, 0, s * z));
/** a round knob with a bronze ring */
export const dial = (x: number, y: number, z: number, r: number): Shapes => [
  ...sides('gun', (s) => new THREE.CylinderGeometry(r, r * 1.08, 0.05, 32).rotateX((s * Math.PI) / 2).translate(...mid(x, x, y)).translate(0, 0, s * z)),
  ...sides('bronze', (s) => new THREE.TorusGeometry(r * 0.80, 0.009, 8, 36).translate(...mid(x, x, y)).translate(0, 0, s * (z + 0.026))),
  ...sides('dark', (s) => plate([[x - 1, y - 5 * r * 10], [x + 1.4, y - 5 * r * 10], [x + 1.4, y + 5 * r * 10], [x - 1, y + 5 * r * 10]], 0.012, 0.002).translate(0, 0, s * (z + 0.027))),
];
export const slanted = (x: number, y0: number, y1: number, wide: number, lean: number): P2[] => [[x + lean, y0], [x + wide + lean, y0], [x + wide, y1], [x, y1]];
export const slots = (from: number[], y0: number, y1: number, wide: number, lean: number, z: number): Shapes => from.flatMap((x) => sides('dark', (s) => plate(round(slanted(x, y0, y1, wide, lean), 2), 0.014, 0.004).translate(0, 0, s * z)));

/** One piece that floats by itself. */
export interface PieceDesign {
  make: () => Shapes;
  /** the beat on which it joins; without one it follows a move of the loop, see `ride` */
  joins?: number;
  /** a move of the loop that carries it: `parts` in timeline.ts */
  ride?: 'slide' | 'barrel' | 'spring' | 'frame' | 'magazine';
  /** where it waits, as an offset from its place, and how it is turned there */
  away?: Vec3;
  turn?: Vec3;
  /** opens to both sides, like wings, by this much */
  wings?: number;
}
export interface WeaponDesign {
  id: string;
  name: string;
  kind: string;
  /** the way the pieces come home: straight up and down, on a spiral, in line, in orbit, or lifted and set down */
  path: 'stack' | 'spiral' | 'line' | 'orbit' | 'heavy';
  /** where the light flies when something joins on beats 4 to 8 */
  sparks: Record<number, Vec3>;
  pieces: PieceDesign[];
}
