/** The glowing dust between the butterflies, sparks, and the sand thrown up when it lands. */
import * as THREE from 'three';
import { adrift, type Frame, type Vec3 } from '../timeline';
import { createButterflies } from './butterflies';
import { type Part, type Weapon, WHIRL } from './weapon';

const VERT = /* glsl */ `
attribute vec3 tint; attribute vec4 dice;
uniform float uDissolve, uTurn, uSize; uniform mat4 uPose;
varying vec3 vColor; varying float vAlpha;
${WHIRL}
void main() {
  float k = smoothstep(0., .40, uDissolve - erodeAt(position));
  vec4 view = viewMatrix * vec4(whirlAt(position, dice, k), 1.);
  float glow = smoothstep(.0, .8, k);
  vColor = mix(tint, mix(vec3(.62, .36, 1.), vec3(1., .78, .94), dice.x), .25 + .70 * glow);
  vAlpha = smoothstep(.0, .06, k) * mix(.9, .55, k);
  gl_Position = projectionMatrix * view;
  gl_PointSize = vAlpha > 0. ? uSize * (.55 + 1.1 * pow(dice.w, 5.) * 2.) / -view.z : 0.;
}`;
const SPLASH = /* glsl */ `
attribute vec4 dice; uniform float uSplash, uSize, uShown; varying vec3 vColor; varying float vAlpha;
void main() {
  float t = uSplash * 1.9, a = 6.2832 * dice.x, out_ = .25 + 1.5 * dice.y * dice.y;
  vec3 p = vec3(-1.36, .02, 0.) + vec3(cos(a) * out_, 1.1 + 2.6 * dice.z * (1.2 - dice.y), sin(a) * out_ * .8) * t - vec3(0., 2.5 * t * t, 0.);
  vec4 view = viewMatrix * vec4(p, 1.);
  vColor = mix(vec3(.36, .28, .50), vec3(.96, .76, 1.), dice.w);
  vAlpha = uSplash > 0. && p.y > 0. ? (1. - uSplash) * uShown : 0.;
  gl_Position = projectionMatrix * view;
  gl_PointSize = vAlpha > 0. ? uSize * (.7 + 1.6 * dice.w * dice.w) / -view.z : 0.;
}`;
const SPARKS = /* glsl */ `
attribute vec4 dice; uniform float uSpark, uSize, uShown; uniform vec3 uFrom; varying vec3 vColor; varying float vAlpha;
void main() {
  float t = uSpark, a = 6.2832 * dice.x, up = dice.y * 2. - 1., reach = (.35 + 1.5 * dice.z * dice.z) * (1. - exp(-4.5 * t));
  vec3 p = uFrom + vec3(cos(a) * sqrt(1. - up * up), up, sin(a) * sqrt(1. - up * up)) * reach - vec3(0., .9 * t * t, 0.);
  vec4 view = viewMatrix * vec4(p, 1.);
  vColor = mix(vec3(.86, .36, .82), vec3(1., .92, .97), dice.w);
  vAlpha = uSpark > 0. ? pow(1. - t, 1.6) * uShown : 0.;
  gl_Position = projectionMatrix * view;
  gl_PointSize = vAlpha > 0. ? uSize * (1.1 + 2.4 * dice.w * dice.w) / -view.z : 0.;
}`;
/** Motes of blue and lavender light that gather around the floating pieces, and leave when the last one is home. */
const MOTES = /* glsl */ `
attribute vec4 dice; uniform float uGather, uSeconds, uSize, uBeat; uniform mat4 uPose; varying vec3 vColor; varying float vAlpha;
void main() {
  float a = 6.2832 * dice.x + uSeconds * (.16 + .20 * dice.z), r = (.75 + 1.25 * dice.y) * mix(1.5, 1., uGather);
  vec3 p = uPose[3].xyz + vec3(1.15 * r * cos(a), (dice.w - .5) * 2.5 + .16 * sin(uSeconds * .8 + 30. * dice.x) + .25 * sin(a * 2.), .8 * r * sin(a));
  vec4 view = viewMatrix * vec4(p, 1.);
  vColor = dice.z < .42 ? vec3(.34, .58, 1.) : dice.z < .80 ? vec3(.80, .62, 1.) : vec3(1., .58, .82);
  vAlpha = uGather * (.25 + .60 * pow(.5 + .5 * sin(uSeconds * (1. + 2. * dice.w) + 50. * dice.y), 2.)) * (.8 + .5 * uBeat);
  gl_Position = projectionMatrix * view;
  gl_PointSize = vAlpha > .02 ? uSize * (1.2 + 2.6 * dice.y * dice.w) / -view.z : 0.;
}`;
const FRAG = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = vAlpha * smoothstep(1., .55, r);
  if (a < .02) discard;
  gl_FragColor = vec4(vColor, a);
}`;

const NOWHERE: Vec3 = [0, 0, 0];
const TINT = { gun: [0.45, 0.48, 0.50], dark: [0.30, 0.31, 0.33], olive: [0.50, 0.56, 0.36], oliveDark: [0.40, 0.44, 0.30], steel: [0.85, 0.86, 0.84], titanium: [0.70, 0.74, 0.80], charcoal: [0.36, 0.38, 0.42], forest: [0.26, 0.46, 0.36], sage: [0.52, 0.58, 0.40], bronze: [0.95, 0.68, 0.42], dot: [1, 0.85, 0.6] };

/** Even random points on the surface of all parts, as flat arrays. */
function sample(pieces: Part[], count: number) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const sums: number[] = [], from: [number, number][] = [];
  let total = 0;
  pieces.forEach(({ mesh }, m) => {
    const g = mesh.geometry, at = g.getAttribute('position'), triangles = (g.index ? g.index.count : at.count) / 3;
    for (let t = 0; t < triangles; t++) {
      const [i, j, k] = [0, 1, 2].map((q) => (g.index ? g.index.getX(t * 3 + q) : t * 3 + q));
      a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, j); c.fromBufferAttribute(at, k);
      total += n.crossVectors(b.sub(a), c.sub(a)).length();
      sums.push(total);
      from.push([m, t]);
    }
  });
  const position = new Float32Array(count * 3), tint = new Float32Array(count * 3), piece = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const want = Math.random() * total;
    let lo = 0, hi = sums.length - 1;
    while (lo < hi) { const h = (lo + hi) >> 1; if (sums[h] < want) lo = h + 1; else hi = h; }
    const [m, t] = from[lo], g = pieces[m].mesh.geometry, at = g.getAttribute('position');
    const [p, q, r] = [0, 1, 2].map((s) => (g.index ? g.index.getX(t * 3 + s) : t * 3 + s));
    let u = Math.random(), v = Math.random();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    a.fromBufferAttribute(at, p); b.fromBufferAttribute(at, q); c.fromBufferAttribute(at, r);
    a.addScaledVector(b.sub(a), u);
    c.sub(new THREE.Vector3().fromBufferAttribute(at, p));
    a.addScaledVector(c, v).toArray(position, i * 3);
    tint.set(TINT[pieces[m].finish], i * 3);
    piece[i] = pieces[m].piece;
  }
  return { position, tint, piece };
}

/** the same for every weapon, so the swarm flies on while the weapon in it changes */
const luck = (count: number) => Float32Array.from({ length: count * 4 }, Math.random);

export function createGrains() {
  const pose = new THREE.Matrix4();
  let weapon: Weapon | null = null, dustLuck = luck(0), wingLuck = luck(0), kept = new Map<Weapon, { swarm: ReturnType<typeof sample>; dust: ReturnType<typeof sample> }>();
  const uniforms = { uDissolve: { value: 0 }, uTurn: { value: 0 }, uSplash: { value: 0 }, uSpark: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uSize: { value: 1 }, uPose: { value: pose }, uPieces: { value: [] as THREE.Matrix4[] }, uGather: { value: 0 }, uSeconds: { value: 0 }, uBeat: { value: 0 }, uShown: { value: 1 } };
  const make = (vertexShader: string) => new THREE.Points(new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const butterflies = createButterflies({ uDissolve: uniforms.uDissolve, uTurn: uniforms.uTurn, uPose: uniforms.uPose, uPieces: uniforms.uPieces, uSize: uniforms.uSize, uShown: uniforms.uShown });
  const sand = make(VERT), splash = make(SPLASH), sparks = make(SPARKS), motes = make(MOTES);
  for (const p of [sand, splash, sparks, motes]) { p.frustumCulled = false; p.renderOrder = 5; }
  for (const [p, n] of [[splash, 2600], [sparks, 420], [motes, 130]] as const) {
    p.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    p.geometry.setAttribute('dice', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4));
  }
  /** finds the places on a weapon where dust and butterflies sit; kept, because it takes a moment */
  function prepare(w: Weapon) {
    if (!kept.has(w)) kept.set(w, { swarm: sample(w.parts, wingLuck.length / 4), dust: sample(w.parts, dustLuck.length / 4) });
    return kept.get(w)!;
  }
  function setWeapon(w: Weapon) {
    const { swarm, dust } = prepare((weapon = w));
    uniforms.uPieces.value = w.matrices;
    butterflies.setHomes(swarm.position, wingLuck, swarm.piece);
    sand.geometry.dispose();
    sand.geometry = new THREE.BufferGeometry();
    for (const [name, values, size] of [['position', dust.position, 3], ['tint', dust.tint, 3], ['piece', dust.piece, 1], ['dice', dustLuck, 4]] as const) sand.geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  return {
    objects: [sand, splash, sparks, motes, ...butterflies.objects],
    prepare, setWeapon,
    setCount(count: number, wings: number) {
      dustLuck = luck(count);
      wingLuck = luck(wings);
      kept = new Map();
      if (weapon) setWeapon(weapon);
    },
    update(f: Frame, turn: number, seconds: number, pixelsPerUnit: number, shown: number) {
      butterflies.update(f, seconds);
      uniforms.uShown.value = shown;
      uniforms.uDissolve.value = f.dissolve;
      uniforms.uTurn.value = turn;
      uniforms.uSplash.value = f.splash;
      uniforms.uSpark.value = f.spark.progress;
      if (weapon) pose.copy(weapon.group.matrixWorld);
      uniforms.uFrom.value.set(...(weapon?.design.sparks[f.spark.beat] ?? NOWHERE)).applyMatrix4(pose);
      uniforms.uSize.value = pixelsPerUnit * 0.0125 * (1 + 0.5 * f.pulse);      // the dust breathes with the beat
      uniforms.uGather.value = adrift(f, 8) * shown;
      uniforms.uSeconds.value = seconds;
      uniforms.uBeat.value = f.pulse;
      motes.visible = uniforms.uGather.value > 0;
      sparks.visible = f.spark.progress > 0 && shown > 0;
      sand.visible = f.dissolve > 0;
      splash.visible = f.splash > 0 && shown > 0;
    },
    dispose() { butterflies.dispose(); for (const p of [sand, splash, sparks, motes]) { p.geometry.dispose(); p.material.dispose(); } },
  };
}
