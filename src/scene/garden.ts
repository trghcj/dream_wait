/** What floats in the air of the garden: blossom petals from the trees, and tiny lights over the flowers. */
import * as THREE from 'three';
import type { Frame } from '../timeline';

const PETAL = /* glsl */ `
attribute vec4 dice; uniform float uSeconds; varying vec2 vAt; varying vec3 vColor;
void main() {
  float t = uSeconds * (.16 + .12 * dice.w), high = 5.4, y = mod(dice.y * high - t, high);
  vec3 at = vec3(mod(dice.x * 15. + uSeconds * .13 + .5 * sin(uSeconds * .7 + 20. * dice.z), 15.) - 8., y, 3.6 - 11. * dice.z);
  at.x += .20 * sin(t * 6. + 30. * dice.x);
  float a = uSeconds * (.5 + dice.x) + 20. * dice.y, b = uSeconds * (.7 + dice.w) + 9. * dice.z;       // they tumble as they fall
  vec3 along = vec3(cos(a), sin(a) * cos(b), sin(a) * sin(b)), wide = vec3(-sin(a), cos(a) * cos(b), cos(a) * sin(b));
  // each one grows in at the top and fades into the sand, so none pops
  float size = (.034 + .030 * dice.w) * smoothstep(0., .5, y) * smoothstep(high, high - .6, y);
  vAt = position.xy;
  vColor = mix(vec3(1., .58, .84), vec3(1., .82, .96), dice.w) * (.82 + .18 * abs(cos(b)));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + size * (along * position.x + wide * position.y), 1.);
}`;
const PETAL_COLOR = /* glsl */ `
varying vec2 vAt; varying vec3 vColor;
void main() {
  float x = vAt.x, wide = .62 * sqrt(max(0., 1. - x * x)) * (.72 + .28 * x), notch = .20 * smoothstep(.22, 0., abs(vAt.y));
  if (abs(vAt.y) > wide || x > .98 - notch) discard;
  gl_FragColor = vec4(vColor * (.80 + .20 * x), 1.);
}`;

const LIGHT = /* glsl */ `
attribute vec4 dice; uniform float uSeconds, uSize, uPulse, uBloom; varying vec4 vLight;
void main() {
  // most gather over the flowers at the left, the rest wander along the water
  float left = step(dice.w, .68), t = uSeconds * (.20 + .22 * dice.x);
  vec3 at = vec3(mix(-1.5 + 6.5 * dice.x, -1.4 - 6.2 * dice.x, left), .12 + 2.1 * dice.y * dice.y, 3.2 - 9. * dice.z);
  at += vec3(.45 * sin(t + 40. * dice.y), .22 * sin(t * 1.7 + 30. * dice.x), .4 * cos(t * .8 + 20. * dice.z));
  vec4 view = viewMatrix * vec4(at, 1.);
  float blink = pow(.5 + .5 * sin(uSeconds * (.8 + 1.4 * dice.z) + 60. * dice.w), 3.);
  vec3 hue = dice.z < .4 ? vec3(1., .78, .62) : dice.z < .72 ? vec3(1., .66, .86) : vec3(.72, .80, 1.);
  vLight = vec4(hue, (.10 + .75 * blink) * (.75 + .30 * uBloom + .25 * uPulse));
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (.09 + .11 * dice.x * dice.x) / -view.z;
}`;
/** a small star with four soft points */
const LIGHT_COLOR = /* glsl */ `
varying vec4 vLight;
void main() {
  vec2 p = (gl_PointCoord - .5) * 2.; float r = length(p);
  float star = exp(-r * r * 26.) + .55 * exp(-abs(p.x) * 26. - abs(p.y) * 3.6) + .55 * exp(-abs(p.y) * 26. - abs(p.x) * 3.6) + .10 * exp(-r * r * 5.);
  gl_FragColor = vec4(mix(vLight.rgb, vec3(1.), .5 * exp(-r * r * 40.)), vLight.a * star * smoothstep(1., .7, r));
}`;

/** the same numbers on every visit */
const numbers = (count: number, seed: number) => Float32Array.from({ length: count * 4 }, (_, i) => Math.abs((Math.sin(i * 78.233 + seed) * 43758.5453) % 1));

export function createGarden() {
  const uniforms = { uSeconds: { value: 0 }, uSize: { value: 1 }, uPulse: { value: 0 }, uBloom: { value: 0 } };
  const quad = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry(), dots = new THREE.BufferGeometry();
  const PETALS = 70, LIGHTS = 110;
  shape.setIndex(quad.index);
  shape.setAttribute('position', quad.getAttribute('position'));
  shape.setAttribute('dice', new THREE.InstancedBufferAttribute(numbers(PETALS, 5), 4));
  shape.instanceCount = PETALS;
  dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LIGHTS * 3), 3));
  dots.setAttribute('dice', new THREE.BufferAttribute(numbers(LIGHTS, 11), 4));
  const petals = new THREE.Mesh(shape, new THREE.ShaderMaterial({ vertexShader: PETAL, fragmentShader: PETAL_COLOR, uniforms, side: THREE.DoubleSide }));
  const lights = new THREE.Points(dots, new THREE.ShaderMaterial({ vertexShader: LIGHT, fragmentShader: LIGHT_COLOR, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  petals.frustumCulled = lights.frustumCulled = false;
  lights.renderOrder = 4;
  return {
    objects: [petals, lights],
    update(f: Frame, seconds: number, pixelsPerUnit: number) {
      uniforms.uSeconds.value = seconds;
      uniforms.uSize.value = pixelsPerUnit;
      uniforms.uPulse.value = f.pulse;
      uniforms.uBloom.value = f.bloom;
    },
    dispose() { for (const m of [petals, lights]) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
