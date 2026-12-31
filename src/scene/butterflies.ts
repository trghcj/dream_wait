/** Blue butterflies: the pistol breaks up into a swarm of them, and a few always fly around the flowers. */
import * as THREE from 'three';
import type { Frame } from '../timeline';
import { WHIRL } from './pistol';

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
  vWing = position.xy; vHue = dice.z; vSeen = k; vGlow = (.80 + .6 * uPulse + .9 * smoothstep(.45, .05, k)) * mix(1., .34, k * smoothstep(.9, -1.7, at.z));
  gl_Position = projectionMatrix * viewMatrix * vec4(k > 0. ? butterfly(at, ahead, flap, size) : vec3(0.), 1.);
}`;

/** `home` is the middle of the path of each of them. */
const FEW = /* glsl */ `
${WINGS}
vec3 path(float t) {
  vec3 w = .55 + .5 * dice.xyz;
  return home + vec3(sin(t * w.x + 6.3 * dice.x) + .4 * sin(t * w.y * 2.3), .38 * sin(t * w.y * 1.4 + 6.3 * dice.y) + .16 * sin(t * 3.1 * w.z), .7 * cos(t * w.z + 6.3 * dice.z)) * (.55 + .5 * dice.w);
}
void main() {
  float t = uSeconds * .62 + 40. * dice.w, beat = uSeconds * (9. + 4. * dice.x) + 6.3 * dice.y;
  vec3 at = path(t), way = path(t + .06) - at, ahead = normalize(vec3(way.x, abs(way.y) + .75 * length(way) + .01, way.z * .5));
  float glide = smoothstep(.1, .9, sin(t * .9 + 6.3 * dice.z));              // now and then they glide
  vWing = position.xy; vHue = dice.z; vSeen = 1.; vGlow = .95 + .8 * uPulse;
  gl_Position = projectionMatrix * viewMatrix * vec4(butterfly(at, ahead, mix(.25 + .95 * sin(beat), .35 + .12 * sin(beat * .3), glide), .125 + .075 * dice.y), 1.);
}`;

/** A morpho: bright blue wings with a dark, spotted rim. */
const FRAG = /* glsl */ `
varying vec2 vWing; varying float vGlow, vHue, vSeen;
float lobe(vec2 p, vec2 c, vec2 r, float a) { p -= c; p = vec2(cos(a) * p.x + sin(a) * p.y, cos(a) * p.y - sin(a) * p.x) / r; return 1. - length(p); }
void main() {
  vec2 p = vec2(abs(vWing.x), vWing.y);
  float fore = lobe(p, vec2(.50, .36), vec2(.56, .33), .55), hind = lobe(p, vec2(.36, -.34), vec2(.40, .36), -.60);
  float wing = max(fore, hind), soft = fwidth(wing) + .001, close = smoothstep(.10, .03, soft), body = 1. - length(vec2(p.x / .045, (p.y - .05) / .42));
  float a = max(smoothstep(-soft, soft, wing), smoothstep(-.2, .2, body));
  if (a < .35 || vSeen <= 0.) discard;
  float vein = .5 + .5 * cos(atan(p.y, p.x + .05) * 26.), rim = smoothstep(.30, .10, wing), spot = smoothstep(.55, .85, vein) * smoothstep(.05, .10, wing) * smoothstep(.20, .14, wing);
  vec3 blue = mix(vec3(.05, .30, 1.), vec3(.22, .72, 1.), smoothstep(.1, .8, wing + .35 * vHue));
  blue = mix(blue, vec3(.52, .42, 1.), .55 * step(.86, vHue));               // a few are violet
  vec3 c = blue * (.80 + .20 * vein) * vGlow + vec3(.25, .45, .6) * smoothstep(.35, .75, wing) * vGlow * .45;
  c = mix(c, vec3(.012, .022, .075), rim * mix(.55, .88, close));
  c = mix(c, vec3(.75, .90, 1.), spot * rim * .85 * close);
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
  const fill = (m: THREE.Mesh, home: Float32Array, dice: Float32Array) => {
    const g = wings();
    m.geometry.dispose();
    m.geometry = g;
    g.instanceCount = home.length / 3;
    g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3));
    g.setAttribute('dice', new THREE.InstancedBufferAttribute(dice, 4));
  };
  fill(few, new Float32Array(HOMES.flat()), Float32Array.from({ length: HOMES.length * 4 }, (_, i) => Math.abs((Math.sin(i * 127.1 + 3) * 43758.5453) % 1)));
  return {
    objects: [swarm, few],
    /** gives every butterfly of the swarm a place on the pistol */
    setHomes: (home: Float32Array, dice: Float32Array) => fill(swarm, home, dice),
    update(f: Frame, seconds: number) {
      uniforms.uSeconds.value = seconds;
      uniforms.uPulse.value = f.pulse;
      swarm.visible = f.dissolve > 0;
    },
    dispose() { for (const m of [swarm, few]) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
