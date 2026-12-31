/** Pastel butterflies: the pistol breaks up into a swarm of them, and a few always fly around the flowers. */
import * as THREE from 'three';
import type { Frame } from '../timeline';
import { WHIRL } from './weapon';

/** Places one point of a butterfly. `flap` is the angle of the wings; the body points along `ahead`. */
const WINGS = /* glsl */ `
attribute vec4 dice; attribute vec3 home;
uniform float uSeconds, uPulse; varying vec2 vWing; varying float vGlow, vHue, vSeen;
vec3 butterfly(vec3 at, vec3 ahead, float flap, float size) {
  vec3 side = normalize(cross(ahead, vec3(0., 0., 1.))), up = cross(side, ahead);
  return at + size * (side * position.x * cos(flap) + up * abs(position.x) * sin(flap) + ahead * position.y);
}
`;

const SWARM = /* glsl */ `
uniform float uDissolve, uTurn; uniform mat4 uPose;
${WINGS}${WHIRL}
void main() {
  float k = smoothstep(0., .40, uDissolve - erodeAt(home));
  vec3 at = whirlAt(home, dice, k);
  float beat = uSeconds * (15. + 9. * dice.w) + 6.2832 * dice.x, flap = .28 + .85 * sin(beat);
  at.y += .022 * k * cos(beat);
  // bodies point upward and outward, so the wings are seen from the front
  float a = 6.2832 * dice.y + uTurn * 5. + .5 * sin(uSeconds * 1.3 + 9. * dice.z);
  vec3 ahead = normalize(vec3(.75 * cos(a), .95, .40 * sin(a)));
  float size = (.036 + .100 * dice.w * dice.w * dice.w) * smoothstep(.02, .30, k) * (1. + .22 * uPulse);
  // those at the back are darker, which gives the swarm depth
  vWing = position.xy; vHue = dice.z; vSeen = k; vGlow = (.80 + .6 * uPulse + .9 * smoothstep(.45, .05, k)) * mix(1., .50, k * smoothstep(.9, -1.7, at.z));
  gl_Position = projectionMatrix * viewMatrix * vec4(k > 0. ? butterfly(at, ahead, flap, size) : vec3(0.), 1.);
}`;

/** `home` is the middle of the path of each of them. */
const PATH = /* glsl */ `
vec3 path(float t) {
  vec3 w = .55 + .5 * dice.xyz;
  return home + vec3(sin(t * w.x + 6.3 * dice.x) + .4 * sin(t * w.y * 2.3), .38 * sin(t * w.y * 1.4 + 6.3 * dice.y) + .16 * sin(t * 3.1 * w.z), .7 * cos(t * w.z + 6.3 * dice.z)) * (.55 + .5 * dice.w);
}
`;
const FEW = /* glsl */ `
${WINGS}${PATH}
void main() {
  float t = uSeconds * .62 + 40. * dice.w, beat = uSeconds * (9. + 4. * dice.x) + 6.3 * dice.y;
  vec3 at = path(t), way = path(t + .06) - at, ahead = normalize(vec3(way.x, abs(way.y) + .75 * length(way) + .01, way.z * .5));
  at += vec3(.022 * sin(beat * .37), .030 * cos(beat), 0.);                   // every stroke lifts them a little
  float glide = smoothstep(.1, .9, sin(t * .9 + 6.3 * dice.z));              // now and then they glide
  vWing = position.xy; vHue = dice.z; vSeen = 1.; vGlow = .95 + .8 * uPulse;
  gl_Position = projectionMatrix * viewMatrix * vec4(butterfly(at, ahead, mix(.25 + .95 * sin(beat), .35 + .12 * sin(beat * .3), glide), .125 + .075 * dice.y), 1.);
}`;

/** Glowing dust that a butterfly leaves on its way; `lag` is how long ago it was there. */
const TRAIL = /* glsl */ `
attribute vec4 dice; attribute vec3 home; attribute vec2 lag; uniform float uSeconds, uPulse, uSize; varying vec4 vDust;
${PATH}
void main() {
  float t = uSeconds * .62 + 40. * dice.w, a = 6.2832 * lag.y;
  vec3 at = path(t - .04 - lag.x * 1.15) + vec3(cos(a * 7.), sin(a * 5.) - 1.1, 0.) * .075 * lag.x;
  vec4 view = viewMatrix * vec4(at, 1.);
  vec3 hue = dice.z < .34 ? vec3(.50, .78, 1.) : dice.z < .60 ? vec3(.78, .62, 1.) : dice.z > .82 ? vec3(1., .94, 1.) : vec3(1., .62, .84);
  vDust = vec4(mix(hue, vec3(1., .94, 1.), .35 * lag.y), pow(1. - lag.x, 1.5) * (.50 + .35 * sin(uSeconds * 5. + a * 9.)) * (.8 + .3 * uPulse));
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (3.6 + 4.6 * lag.y * lag.y) * (1. - .5 * lag.x) / -view.z;
}`;
const DUST = /* glsl */ `
varying vec4 vDust;
void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vDust.rgb, vDust.a * (exp(-r * r * 9.) + .22 * smoothstep(1., 0., r)) * step(r, 1.)); }`;

/** Bright pastel wings with a dark, spotted rim. */
const FRAG = /* glsl */ `
varying vec2 vWing; varying float vGlow, vHue, vSeen;
float lobe(vec2 p, vec2 c, vec2 r, float a) { p -= c; p = vec2(cos(a) * p.x + sin(a) * p.y, cos(a) * p.y - sin(a) * p.x) / r; return 1. - length(p); }
void main() {
  vec2 p = vec2(abs(vWing.x), vWing.y);
  float fore = lobe(p, vec2(.50, .36), vec2(.56, .33), .55), hind = lobe(p, vec2(.36, -.34), vec2(.40, .36), -.60);
  // some have rounder wings, some have tails
  float kind = fract(vHue * 7.); if (kind > .62) hind = max(hind, lobe(p, vec2(.44, -.66), vec2(.10, .26), .22)); else if (kind < .25) fore = max(fore, lobe(p, vec2(.52, .30), vec2(.46, .42), .2));
  float wing = max(fore, hind), soft = fwidth(wing) + .001, close = smoothstep(.10, .03, soft), body = 1. - length(vec2(p.x / .045, (p.y - .05) / .42));
  float a = max(smoothstep(-soft, soft, wing), smoothstep(-.2, .2, body));
  if (a < .35 || vSeen <= 0.) discard;
  float vein = .5 + .5 * cos(atan(p.y, p.x + .05) * 26.), rim = smoothstep(.30, .10, wing), spot = smoothstep(.55, .85, vein) * smoothstep(.05, .10, wing) * smoothstep(.20, .14, wing);
  float inner = smoothstep(.1, .8, wing + .25 * vHue);
  // soft blue, lavender, rose and white, and each a little different
  vec3 blue = vHue < .34 ? mix(vec3(.24, .48, 1.), vec3(.58, .86, 1.), inner) : vHue < .60 ? mix(vec3(.46, .30, .98), vec3(.78, .64, 1.), inner) : vHue > .82 ? mix(vec3(.66, .62, .96), vec3(1., .96, 1.), inner) : mix(vec3(.96, .40, .74), vec3(1., .72, .90), inner);
  blue = mix(blue, blue.brg, .16 * fract(vHue * 23.));
  vec3 c = blue * (.80 + .20 * vein) * vGlow + vec3(.48, .38, .50) * smoothstep(.35, .75, wing) * vGlow * .45;
  c = mix(c, vec3(.085, .040, .170), rim * mix(.55, .88, close));
  c = mix(c, vec3(1., .88, .97), spot * rim * .85 * close);
  c = mix(c, vec3(.02, .02, .05), smoothstep(-.1, .3, body));
  gl_FragColor = vec4(c, 1.);
}`;

/** two wings, side by side */
function wings(): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), flat = new THREE.PlaneGeometry(2, 1.7, 2, 1).translate(0, 0.02, 0);
  g.setIndex(flat.index);
  g.setAttribute('position', flat.getAttribute('position'));
  return g;
}

/** Where the ones that always fly are: around the flowers at the left, and a few close to the pistol. */
const HOMES = [
  [-3.1, 1.0, 1.2], [-2.4, 0.8, 2.2], [-3.6, 1.7, -1], [-2.2, 1.5, 0.4], [-4.6, 1.2, -2.5], [-1.9, 0.7, 1.6], [-5.4, 2.2, -4], [-3.0, 2.6, 0], [-1.5, 3.3, 0.5],
  [1.7, 3.1, 0.2], [2.4, 1.8, -0.6], [-0.9, 0.7, 2.4], [1.3, 0.9, 1.0], [3.4, 2.6, -1.5], [-6.5, 1.4, -6], [-4.2, 3.4, -2], [0.6, 3.7, -0.8], [-1.4, 1.1, -3],
];

export function createButterflies(shared: Record<string, THREE.IUniform>) {
  const uniforms = { ...shared, uSeconds: { value: 0 }, uPulse: { value: 0 } };
  const make = (vertexShader: string) => {
    const m = new THREE.Mesh(wings(), new THREE.ShaderMaterial({ vertexShader, fragmentShader: FRAG, uniforms, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    return m;
  };
  const swarm = make(SWARM), few = make(FEW);
  const fill = (m: THREE.Mesh, home: Float32Array, dice: Float32Array, piece?: Float32Array) => {
    const g = wings();
    m.geometry.dispose();
    m.geometry = g;
    g.instanceCount = home.length / 3;
    g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3));
    g.setAttribute('dice', new THREE.InstancedBufferAttribute(dice, 4));
    if (piece) g.setAttribute('piece', new THREE.InstancedBufferAttribute(piece, 1));
  };
  fill(few, new Float32Array(HOMES.flat()), Float32Array.from({ length: HOMES.length * 4 }, (_, i) => Math.abs((Math.sin(i * 127.1 + 3) * 43758.5453) % 1)));
  const LONG = 26, count = HOMES.length * LONG, dust = new THREE.BufferGeometry(), paths = few.geometry;
  const each = (name: string, size: number, value: (butterfly: number, step: number, n: number) => number) =>
    dust.setAttribute(name, new THREE.BufferAttribute(Float32Array.from({ length: count * size }, (_, i) => { const p = Math.floor(i / size); return value(Math.floor(p / LONG), p % LONG, i % size); }), size));
  each('position', 3, () => 0);
  each('home', 3, (b, _, n) => paths.getAttribute('home').array[b * 3 + n]);
  each('dice', 4, (b, _, n) => paths.getAttribute('dice').array[b * 4 + n]);
  each('lag', 2, (b, s, n) => (n ? Math.abs((Math.sin((b * LONG + s) * 91.7) * 43758.5453) % 1) : (s + 1) / LONG));
  const trails = new THREE.Points(dust, new THREE.ShaderMaterial({ vertexShader: TRAIL, fragmentShader: DUST, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trails.frustumCulled = false;
  trails.renderOrder = 4;
  return {
    objects: [swarm, few, trails],
    /** gives every butterfly of the swarm a place on the pistol */
    setHomes: (home: Float32Array, dice: Float32Array, piece: Float32Array) => fill(swarm, home, dice, piece),
    update(f: Frame, seconds: number) {
      uniforms.uSeconds.value = seconds;
      uniforms.uPulse.value = f.pulse;
      swarm.visible = f.dissolve > 0;
    },
    dispose() { for (const m of [swarm, few, trails]) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
