/** Night flowers and grass on the beach. They sway, and open wide when something clicks in. */
import * as THREE from 'three';
import type { Frame } from '../timeline';

const FLOWER = /* glsl */ `
attribute vec4 part, place, dice;            // part: kind, which one, along, across. place: x, z, height, turn
uniform float uSeconds, uBloom, uPulse; varying vec3 vColor, vGlow; varying vec3 vPetal;
void main() {
  float kind = part.x, along = part.z, across = part.w, tall = place.z, size = .072 + .050 * dice.y * dice.y;
  float wind = .07 * sin(uSeconds * 1.1 + place.x * 1.3 + place.y) + .03 * sin(uSeconds * 2.7 + 9. * dice.x);
  vec2 lean = vec2(wind + .10 * (dice.x - .5), .06 * sin(uSeconds * .9 + place.y * 2.) + .05);
  float ripple = clamp(uBloom * 1.25 - .25 * dice.z, 0., 1.), nod = .30 + .75 * dice.x;
  // moon white, baby blue, lavender and rose
  vec3 hue = dice.w < .26 ? vec3(1.42, 1.22, 1.46) : dice.w < .50 ? vec3(.62, .88, 1.56) : dice.w < .74 ? vec3(.96, .72, 1.50) : vec3(1.50, .84, 1.34);
  vec3 p, green = vec3(.030, .095, .105);
  vPetal = vec3(0.); vGlow = vec3(0.);
  if (kind < .5) {                           // stem
    p = vec3(across * .011, along * tall, 0.);
    vColor = green * (.5 + .9 * along);
  } else if (kind < 1.5) {                   // petal
    float a = part.y * 1.2566 + .3 * dice.x, open = mix(.50, 1.28, ripple) + .16 * dice.y, r = along * size * (1. + .15 * ripple);
    float tilt = open + .55 * along * along * ripple, wide = size * .56 * pow(sin(3.1416 * (.10 + .74 * along)), .8);
    vec3 q = vec3(across * wide, r * cos(tilt) + .018, r * sin(tilt) - .25 * wide * across * across);
    p = vec3(cos(a) * q.x + sin(a) * q.z, q.y, cos(a) * q.z - sin(a) * q.x);
    p = vec3(p.x, cos(nod) * p.y - sin(nod) * p.z, sin(nod) * p.y + cos(nod) * p.z);   // the face turns to the viewer
    p.y += tall;
    // petals toward the moon are lighter; the rest of the light comes from inside the flower
    vColor = hue * (.40 + .24 * cos(a - 1.2) + .10 * dice.x);
    vGlow = mix(hue, vec3(1., .84, .95), .30) * (.14 + .85 * ripple + .30 * uPulse);
    vPetal = vec3(along, across, 1.);
  } else if (kind < 2.5) {                   // heart
    float a = part.y * 1.0472;
    vec3 q = vec3(cos(a), 0., sin(a)) * size * .17 * along + vec3(0., .036 * (1.3 - along), 0.);
    p = vec3(q.x, cos(nod) * q.y - sin(nod) * q.z + tall, sin(nod) * q.y + cos(nod) * q.z);
    vColor = vec3(1., .80, .52) * (.55 + .55 * ripple + .3 * uPulse);
  } else {                                   // leaf
    float a = part.y * 2.4 + 6.28 * dice.z, w = .028 * sin(3.1416 * (.06 + .9 * along)), l = tall * .55;
    p = vec3(cos(a), 0., sin(a)) * along * l * .55 + vec3(-sin(a), 0., cos(a)) * across * w + vec3(0., tall * .12 + l * (along - .55 * along * along), 0.);
    vColor = green * (.55 + 1.0 * along) * (.8 + .3 * across);
  }
  float c = cos(place.w), s = sin(place.w);
  p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  p.xz += lean * p.y * p.y * 1.6;
  p.xz += place.xy;
  vColor *= mix(1., .5, smoothstep(5., 26., -place.y));
  vGlow *= mix(1., .6, smoothstep(5., 26., -place.y));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const GRASS = /* glsl */ `
attribute vec4 place, dice; uniform float uSeconds, uBloom; varying vec3 vColor;
void main() {
  float t = position.y, wind = .16 * sin(uSeconds * 1.2 + place.x * 1.1 + place.y) + .05 * sin(uSeconds * 3.1 + 20. * dice.x), c = cos(place.w), s = sin(place.w);
  vec3 p = vec3(position.x * .013 * (1. - t), t * place.z, 0.);
  p = vec3(c * p.x, p.y, s * p.x);
  p.xz += (vec2(wind, .05) + (dice.xy - .5) * .9) * t * t * place.z;
  p.xz += place.xy;
  vColor = mix(vec3(.010, .030, .045), mix(vec3(.08, .15, .21), vec3(.21, .19, .38), dice.z), t) * (.8 + .5 * uBloom) * mix(1., .55, smoothstep(5., 26., -place.y));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const PETALS = /* glsl */ `
varying vec3 vColor, vGlow, vPetal;
void main() {
  float along = vPetal.x, across = vPetal.y, vein = .5 + .5 * cos(across * 15. + across * along * 5.);
  vec3 c = vColor;
  if (vPetal.z > .5) {
    c *= (.42 + .75 * along) * (.93 + .07 * vein) * (1. - .30 * across * across) + .10 * smoothstep(.80, 1., along);
    c += vGlow * (exp(-along * 4.6) + .10 * vein * (1. - along));
  }
  gl_FragColor = vec4(c, 1.);
}`;
const FRAG = /* glsl */ `varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.); }`;

/** the same numbers on every visit (mulberry32) */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One flower as strips; the shader gives them their shape. */
function flower(): THREE.InstancedBufferGeometry {
  const part: number[] = [], index: number[] = [];
  const strip = (kind: number, which: number, long: number, across: number) => {
    const base = part.length / 4;
    for (let i = 0; i <= long; i++) for (let j = 0; j <= across; j++) part.push(kind, which, i / long, (j / across) * 2 - 1);
    for (let i = 0; i < long; i++) for (let j = 0; j < across; j++) {
      const a = base + i * (across + 1) + j, b = a + across + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  };
  strip(0, 0, 4, 1);
  for (let k = 0; k < 5; k++) strip(1, k, 5, 2);
  const heart = part.length / 4;
  part.push(2, 0, 0, 0);
  for (let k = 0; k <= 6; k++) part.push(2, k, 1, 0);
  for (let k = 1; k <= 6; k++) index.push(heart, heart + k, heart + k + 1);
  strip(3, 0, 4, 1);
  strip(3, 1, 4, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(index);
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 4));
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((part.length / 4) * 3), 3));
  return g;
}

/** Patches of flowers on the dry sand: x, z, radius, how thickly they grow. */
const PATCHES = [
  [-3.0, 2.0, 0.9, 26], [-2.2, 3.3, 0.55, 16], [-4.2, 0.0, 1.2, 26], [-3.1, -1.8, 0.9, 16], [-5.8, -3.0, 1.6, 30], [-4.2, -5.6, 1.4, 22],
  [-8.5, -7.5, 2.4, 34], [-6.2, -11, 2.0, 26], [-12, -14, 3.5, 36], [-9.5, -20, 3.5, 30], [-1.9, 1.0, 0.45, 9], [-17, -24, 5, 36],
];

export function createFlowers() {
  const roll = random(7), place: number[] = [], dice: number[] = [], blades: number[] = [], bladeDice: number[] = [];
  for (const [x, z, reach, count] of PATCHES) {
    const spot = () => { const a = roll() * Math.PI * 2, r = reach * Math.sqrt(roll()) * (0.8 + 0.4 * roll()); return [x + r * Math.cos(a), z + 0.7 * r * Math.sin(a)]; };
    for (let i = 0; i < count * 1.6; i++) {
      place.push(...spot(), 0.20 + 0.40 * roll(), (roll() - 0.5) * 1.6);
      dice.push(roll(), roll(), roll(), roll());
    }
    for (let i = 0; i < count * 14; i++) {
      blades.push(...spot(), 0.12 + 0.34 * roll() * roll() + 0.08 * roll(), roll() * Math.PI);
      bladeDice.push(roll(), roll(), roll(), roll());
    }
  }
  const uniforms = { uSeconds: { value: 0 }, uBloom: { value: 0 }, uPulse: { value: 0 } };
  const make = (geometry: THREE.InstancedBufferGeometry, vertexShader: string, fragmentShader: string, at: number[], numbers: number[]) => {
    geometry.instanceCount = at.length / 4;
    geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    geometry.setAttribute('dice', new THREE.InstancedBufferAttribute(new Float32Array(numbers), 4));
    const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    return m;
  };
  const blade = new THREE.InstancedBufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const objects = [make(flower(), FLOWER, PETALS, place, dice), make(blade, GRASS, FRAG, blades, bladeDice)];
  return {
    objects,
    update(f: Frame, seconds: number) {
      uniforms.uSeconds.value = seconds;
      uniforms.uBloom.value = f.bloom;
      uniforms.uPulse.value = f.pulse;
    },
    dispose() { for (const m of objects) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
