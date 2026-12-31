/** Builds a weapon from its design, and moves its pieces. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { adrift, type Frame } from '../timeline';
import { ERODE, type Finish, MATERIALS, shared, type WeaponDesign } from './weapons/kit';

/** The way of a grain or a butterfly: from its place on the pistol into a slow whirl, and back. Needs uPose, uPieces and uTurn. */
export const MOST = 12;                                 // pieces of one weapon
/** `piece` says which piece it sits on: that may still be floating about. */
export const WHIRL = /* glsl */ `
attribute float piece; uniform float uShown; uniform mat4 uPieces[${MOST}];
${ERODE}
vec3 whirlAt(vec3 spot, vec4 dice, float k) {
  vec3 home = (uPose * uPieces[int(piece + .5)] * vec4(spot, 1.)).xyz;
  // everything scales with k, so each one leaves from and returns to its place
  float r = .30 + 2.5 * dice.x, spread = dice.z + fract(dice.z * 57.3) + fract(dice.w * 91.7) - 1.5;
  float a = 2.0944 * floor(dice.y * 3.) + (fract(dice.y * 3.) - .5) * (.5 + .9 * dice.w) - r * 1.5 + uTurn * 5.;
  vec3 whirl = vec3(uPose[3].x + r * cos(a), uPose[3].y - .15 + spread * (.70 + .75 * dice.w) + .42 * r * sin(a + .6) * .8, r * sin(a));
  // without a weapon they come out of the air in their whirl, or they would draw its shape
  vec3 p = mix(home, whirl, mix(1., k * k * (.80 + .20 * dice.w), uShown));
  p.y += .7 * sin(3.1416 * k) * dice.w;
  p.x += .5 * sin(3.1416 * k) * (dice.x - .3);
  return p;
}
`;

/** Only the harder beats flash: 0 for a gentle one, 1 for a click. */
export const flash = (f: Frame) => Math.max(0, f.pulse - 0.42) / 0.58;

/** `piece` is the place in the design's list */
export interface Part { piece: number; finish: Finish; mesh: THREE.Mesh }
export type Weapon = ReturnType<typeof createWeapon>;

/** the way home, for how far a piece still is: turns and shifts its waiting place */
function along(path: WeaponDesign['path'], at: THREE.Vector3, k: number, i: number, seconds: number) {
  if (path === 'spiral') at.applyAxisAngle(Z, 1.5 * k * (1 - k) + 0.05 * k * Math.sin(seconds * 0.5));
  else if (path === 'orbit') at.applyAxisAngle(Y, 1.9 * (1 - k) * k + 0.24 * k * Math.sin(seconds * 0.45 + i * 0.4));
  else if (path === 'heavy') at.y += 0.34 * Math.sin(Math.PI * k) ** 2;
  else if (path === 'line') at.x += (i % 2 ? -0.16 : 0.16) * Math.sin(Math.PI * k);
  else { at.y += 0.10 * Math.sin(Math.PI * k); at.z += 0.10 * Math.sin(Math.PI * k); }
}
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), spot = new THREE.Vector3(), back = new THREE.Matrix4();

export function createWeapon(design: WeaponDesign) {
  const group = new THREE.Group(), parts: Part[] = [], matrices = Array.from({ length: MOST }, () => new THREE.Matrix4());
  const pieces = design.pieces.map((d, piece) => {
    // everything of one finish becomes one mesh; wings keep their two sides apart
    const heaps = new Map<string, { finish: Finish; side: number; all: THREE.BufferGeometry[] }>();
    for (const [finish, geometry] of d.make()) {
      const plain = geometry.index ? geometry.toNonIndexed() : geometry;
      plain.deleteAttribute('uv');
      plain.computeBoundingBox();
      const side = d.wings ? Math.sign(plain.boundingBox!.min.z + plain.boundingBox!.max.z) : 0, key = finish + side;
      if (!heaps.has(key)) heaps.set(key, { finish, side, all: [] });
      heaps.get(key)!.all.push(plain);
    }
    const outer = new THREE.Group(), inner = new THREE.Group(), wings: [THREE.Mesh, number][] = [];
    for (const { finish, side, all } of heaps.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(all), MATERIALS[finish]);
      for (const g of all) g.dispose();
      inner.add(mesh);
      parts.push({ piece, finish, mesh });
      if (side) wings.push([mesh, side]);
    }
    // they turn around their own middle: the group sits there, and its meshes are moved back by as much
    const middle = new THREE.Box3().setFromObject(inner).getCenter(new THREE.Vector3());
    inner.position.copy(middle).negate();
    group.add(outer.add(inner));
    return { joins: d.joins, ride: d.ride, outer, middle, wings, away: d.away ?? [0, 0, 0], turn: d.turn ?? [0, 0, 0] };
  });
  return {
    design, group, parts, matrices,
    update(f: Frame, seconds: number, shown = 1) {
      group.position.set(...f.pistol.position);
      group.rotation.set(...f.pistol.rotation);
      pieces.forEach(({ outer, middle, wings, away, turn, joins, ride }, i) => {
        const k = joins ? adrift(f, joins, i) : 0, sway = 0.035 * k * Math.sin(seconds * 0.9 + i * 1.9);       // they breathe while they wait
        spot.set(away[0], away[1], away[2]).multiplyScalar(k);
        if (k > 0) along(design.path, spot, k, i, seconds);
        if (ride) spot.add(shift.set(...f.parts[ride]));
        outer.position.copy(middle).add(spot);
        outer.position.y += sway;
        outer.rotation.set(turn[0] * k + sway, turn[1] * k + 1.5 * sway, turn[2] * k);
        for (const [mesh, side] of wings) { mesh.position.z = side * (design.pieces[i].wings ?? 0) * k; mesh.rotation.y = -0.22 * side * k; }
        outer.updateMatrix();
        matrices[i].copy(outer.matrix).multiply(back.makeTranslation(-middle.x, -middle.y, -middle.z));
      });
      group.scale.setScalar((1 + 0.022 * f.pulse) * (0.7 + 0.3 * shown));
      shared.uShown.value = shown;
      shared.uDissolve.value = f.dissolve;
      shared.uFlash.value = flash(f);
      shared.uSweep.value = f.star;
      group.visible = f.dissolve < 0.62 && shown > 0;
      group.updateMatrixWorld();
    },
    dispose() { for (const p of parts) p.mesh.geometry.dispose(); },
  };
}
const shift = new THREE.Vector3();
