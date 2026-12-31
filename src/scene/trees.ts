/** Pines at the edge of the beach, close enough to move against the painted forest, and stones and shells on the sand. */
import * as THREE from 'three';
import { NOISE } from './glsl';

const VERT = /* glsl */ `
attribute vec4 place, dice; attribute float tip; uniform float uSeconds, uSqueeze; varying vec3 vNormal_, vAt; varying float vTip, vFar;
void main() {
  vec3 p = position; float c = cos(6.28 * dice.x), s = sin(6.28 * dice.x);
  p.xz *= .80 + .45 * dice.y;
  p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x) * place.z;
  p.x += .014 * p.y * p.y / place.z * sin(uSeconds * .9 + place.x) + .05 * tip * sin(uSeconds * 1.9 + p.y * 3. + 9. * dice.z);
  vNormal_ = vec3(c * normal.x + s * normal.z, normal.y, c * normal.z - s * normal.x);
  vAt = position * vec3(9., 14., 9.) + 20. * dice.xyz; vTip = tip; vFar = -place.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(place.x / uSqueeze, 0., place.y), 1.);
}`;
const FRAG = /* glsl */ `
varying vec3 vNormal_, vAt; varying float vTip, vFar; uniform float uBright;
${NOISE}
void main() {
  float needles = noise3(vAt * vec3(5., 1.6, 5.)) * .6 + noise3(vAt * 13.) * .4;
  if (vTip > .55 && needles < (vTip - .55) * 1.25) discard;                       // ragged ends
  float moon = clamp(dot(normalize(vNormal_), normalize(vec3(.72, .45, -.45))) * .6 + .4, 0., 1.);
  vec3 c = mix(vec3(.010, .018, .055), vec3(.050, .100, .175), needles) + vec3(.44, .40, .76) * pow(moon, 2.5) * needles * (.35 + .75 * max(vTip, 0.)) * (.9 + .2 * uBright);
  if (vTip < 0.) c = vec3(.075, .055, .110) * (.5 + needles);
  c = mix(c, vec3(.130, .120, .310), .62 * (1. - exp(-vFar / 60.)));
  gl_FragColor = vec4(c, 1.);
}`;

/** One pine, a unit tall: a trunk and layers of drooping branches with pointed ends. */
function pine(): THREE.InstancedBufferGeometry {
  const at: number[] = [], tip: number[] = [], index: number[] = [], TIERS = 13, ROUND = 18;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; at.push(0.022 * Math.cos(a), 0, 0.022 * Math.sin(a), 0.006 * Math.cos(a), 0.9, 0.006 * Math.sin(a)); tip.push(-1, -1); }
  for (let i = 0; i < 6; i++) { const a = i * 2, b = ((i + 1) % 6) * 2; index.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let t = 0; t < TIERS; t++) {
    const k = t / (TIERS - 1), y = 0.13 + 0.80 * k ** 0.92, wide = 0.205 * (1 - k) ** 0.80 + 0.018, base = at.length / 3;
    at.push(0, y + 0.075, 0); tip.push(0);
    for (const [out, drop, end] of [[0.5, 0.025, 0.45], [1, 0, 1]]) for (let i = 0; i < ROUND; i++) {
      const a = ((i + (t % 2) * 0.5) / ROUND) * Math.PI * 2, r = wide * out * (i % 2 ? 0.62 + 0.38 * (1 - end) : 1) * (0.86 + 0.28 * Math.abs(Math.sin(i * 12.9 + t * 7.7)));
      at.push(r * Math.cos(a), y + drop - (i % 2 ? 0 : 0.018 * end), r * Math.sin(a)); tip.push(end);
    }
    for (let i = 0; i < ROUND; i++) { const a = base + 1 + i, b = base + 1 + ((i + 1) % ROUND); index.push(base, b, a, a, b, a + ROUND, a + ROUND, b, b + ROUND); }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** groves: x, z, spread, how many, how tall */
const GROVES = [[-24, -40, 6, 9, 8.5], [-31, -52, 8, 12, 11], [-19.5, -31, 2.6, 5, 7], [-15.5, -22, 1.4, 3, 5.6], [-40, -62, 9, 12, 13], [-26, -66, 7, 9, 11]];
const chance = (n: number) => Math.abs((Math.sin(n * 127.1 + 3.3) * 43758.5453) % 1);

export function createTrees() {
  const place: number[] = [], dice: number[] = [];
  let n = 0;
  for (const [x, z, reach, count, tall] of GROVES) for (let i = 0; i < count; i++) {
    const a = chance(n++) * Math.PI * 2, r = reach * Math.sqrt(chance(n++));
    place.push(x + r * Math.cos(a), z + 0.7 * r * Math.sin(a), tall * (0.6 + 0.5 * chance(n++)), 0);
    dice.push(chance(n++), chance(n++), chance(n++), chance(n++));
  }
  const uniforms = { uSeconds: { value: 0 }, uSqueeze: { value: 1 }, uBright: { value: 0 } }, shape = pine();
  shape.instanceCount = place.length / 4;
  shape.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  shape.setAttribute('dice', new THREE.InstancedBufferAttribute(new Float32Array(dice), 4));
  const pines = new THREE.Mesh(shape, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.DoubleSide }));
  pines.frustumCulled = false;

  // stones, worn round by the sea, and pale shells between them
  const lump = new THREE.SphereGeometry(1, 28, 18), points = lump.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)], k = 1 + 0.17 * Math.sin(x * 3.1 + y * 2) * Math.cos(z * 3.7) + 0.08 * Math.sin(y * 6 + x * 5) * Math.sin(z * 5);
    points.setXYZ(i, x * k, y * k * 0.62, z * k);
  }
  lump.computeVertexNormals();
  const stone = new THREE.MeshStandardMaterial({ color: 0x1d1b30, roughness: 0.74, envMapIntensity: 0.55 });
  const stones = new THREE.InstancedMesh(lump, stone, 74), pose = new THREE.Object3D(), color = new THREE.Color();
  // the big ones first, in two groups
  const BIG = [[-0.6, -9.5, 0.75], [0.2, -10.4, 0.5], [-1.5, -10.2, 0.42], [-5.8, -21, 1.3], [-4.4, -22.4, 0.9], [-7.2, -22.5, 0.7], [-4.9, 2.9, 0.30], [-5.3, 2.5, 0.2]];
  for (let i = 0; i < stones.count; i++) {
    const big = BIG[i], z = 4.6 - 17 * chance(i + 300) ** 1.4, size = big ? big[2] : 0.022 + 0.06 * chance(i + 400) ** 3;
    pose.position.set(big ? big[0] : 1.3 + 0.33 * z + 0.95 * Math.sin(z * 0.085 + 0.5) - 2.6 * chance(i + 500) ** 1.6, size * 0.12, big ? big[1] : z);
    pose.rotation.set(0.3 * chance(i + 1), 6.28 * chance(i + 2), 0.3 * chance(i + 3));
    pose.scale.setScalar(size);
    pose.updateMatrix();
    stones.setMatrixAt(i, pose.matrix);
    stones.setColorAt(i, big ? color.setRGB(1, 1, 1.05) : chance(i + 4) < 0.4 ? color.setRGB(26, 20, 24) : color.setRGB(2.6, 2.4, 3));
  }
  stones.frustumCulled = false;
  return {
    objects: [pines, stones],
    update(seconds: number, squeeze: number, bright: number) {
      uniforms.uSeconds.value = seconds;
      uniforms.uSqueeze.value = squeeze;
      uniforms.uBright.value = bright;
    },
    dispose() { shape.dispose(); pines.material.dispose(); lump.dispose(); stone.dispose(); stones.dispose(); },
  };
}
