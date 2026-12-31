/** Draws one Frame of the loop. */
import * as THREE from 'three';
import { adrift, frameAt, LOOP_BEATS, type Frame } from '../timeline';
import { SETTINGS, type Quality } from '../quality';
import { createFlowers } from './flowers';
import { createGarden } from './garden';
import { createGrains } from './grains';
import { createShore } from './shore';
import { createSky } from './sky';
import { createTrees } from './trees';
import { aim } from './view';
import { createWeapon, flash, type Weapon } from './weapon';
import { WEAPONS } from './weapons';

/** A small sky for the metal to mirror: night blue, the moon at the right, city light low down, dark sand below. */
export function mirrorSky(renderer: THREE.WebGLRenderer): THREE.Texture {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `varying vec3 v; void main() {
      vec3 d = normalize(v);
      vec3 c = mix(vec3(.42, .34, .58), vec3(.12, .13, .32), smoothstep(0., .55, d.y));
      c += vec3(.95, .42, .52) * smoothstep(.55, .98, dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(.45, 0., -.88)))) * smoothstep(.16, .0, abs(d.y));
      c = mix(c, vec3(.07, .08, .14), smoothstep(.03, -.12, d.y));
      c += vec3(12.5, 12., 15.) * smoothstep(.93, .995, dot(d, normalize(vec3(.62, .38, -.60))));
      c += vec3(2.9, 2.9, 3.6) * smoothstep(.72, .95, dot(d, normalize(vec3(-.45, .75, .55))));
      gl_FragColor = vec4(c, 1.); }`,
  }));
  const maker = new THREE.PMREMGenerator(renderer);
  const texture = maker.fromScene(new THREE.Scene().add(ball), 0.02).texture;
  maker.dispose();
  ball.geometry.dispose();
  ball.material.dispose();
  return texture;
}

/** the camera's place in the loop: it moves in a little with every click */
export const cameraOf = (f: Frame): Frame['camera'] => ({ ...f.camera, distance: f.camera.distance - 0.14 * flash(f) });

/** seconds until the movement of the sea repeats */
const SEA = (LOOP_BEATS * 60) / 66;

function glow(color: string, size: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, color);
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
}

/** An army tent with a lamp inside and a low wall of sandbags, at the back of the beach. */
function createTent() {
  const group = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x4d5648, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xff9a72, emissiveIntensity: 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1428, roughness: 1, side: THREE.DoubleSide, emissive: 0xffb07a, emissiveIntensity: 0 });
  const bags = new THREE.MeshStandardMaterial({ color: 0x6f6c78, roughness: 1 });
  const W = 2.5, H = 2.7, L = 5.2;
  /** a flat piece from its corners */
  const sheet = (corners: number[][], m: THREE.Material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
    g.setIndex(corners.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, m));
  };
  for (const s of [-1, 1]) {
    sheet([[0, H, 0], [s * W, 0.5, 0], [s * W, 0.5, -L], [0, H, -L]], cloth);
    sheet([[s * W, 0.5, 0], [s * W * 1.03, 0, 0], [s * W * 1.03, 0, -L], [s * W, 0.5, -L]], cloth);
    sheet([[0, H, 0], [s * W, 0.5, 0], [s * W, 0, 0], [s * 0.55, 0, 0]], cloth);       // front, open in the middle
  }
  sheet([[0, H - 0.05, -0.3], [-0.9, 0, -0.3], [0.9, 0, -0.3]], dark);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(0.95, 0.42, 0.55), bags);
    bag.position.set(-3.6 - i * 0.86 - row * 0.43, 0.2 + row * 0.36, 1.1 + 0.08 * Math.sin(i * 5));
    group.add(bag);
  }
  group.rotation.y = 0.30;
  const light = glow('rgba(255,168,128,0.95)', 7);
  light.position.set(0, 1.1, 0.5);
  group.add(light);
  return {
    group,
    update(on: number) {
      cloth.emissiveIntensity = 0.012 + 0.075 * on;
      dark.emissiveIntensity = 0.5 + 1.8 * on;
      light.material.opacity = 0.35 + 0.65 * on;
    },
    dispose() { group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const m of [cloth, dark, bags]) m.dispose(); },
  };
}

export async function createScene(canvas: HTMLCanvasElement, quality: Quality, chosen = 0) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.5, 90000);
  scene.environment = mirrorSky(renderer);
  const sky = await createSky(quality === 'low'), shore = createShore(renderer, sky.texture, sky.corners);
  const grains = createGrains(), tent = createTent(), flowers = createFlowers(), garden = createGarden(), trees = createTrees();
  const moon = new THREE.DirectionalLight(0xe9e4ff, 4.0), fill = new THREE.DirectionalLight(0xf0ecff, 2.6);
  moon.position.set(6, 4.2, -4.6);
  fill.position.set(-4, 5, 7);
  // light behind the weapon while it comes together
  const halo = glow('rgba(150,130,255,0.55)', 1);
  // a little heap where the muzzle goes in
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x35345c, roughness: 1, envMapIntensity: 0.7 }));
  const bumpy = heap.geometry.getAttribute('position');
  for (let i = 0; i < bumpy.count; i++) {
    const x = bumpy.getX(i), z = bumpy.getZ(i), k = 1 + 0.10 * Math.sin(x * 9 + z * 4) * Math.cos(z * 11);
    bumpy.setXYZ(i, x * k, Math.max(0, bumpy.getY(i) * k) ** 1.7, z * k);
  }
  heap.geometry.computeVertexNormals();
  heap.position.set(-1.4, 0, 0);
  scene.add(sky.mesh, shore.mesh, halo, tent.group, ...flowers.objects, ...garden.objects, ...trees.objects, heap, moon, fill, ...grains.objects);

  let now = quality, width = 1, height = 1, covered = 0;
  function fit() {
    const s = SETTINGS[now], device = window.devicePixelRatio || 1;
    renderer.setPixelRatio(now === 'high' ? Math.min(device, s.pixelRatio) : Math.min(device, 1.5) * s.pixelRatio);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(shore.uniforms.uSize.value);
  }
  function setQuality(q: Quality) {
    now = q;
    grains.setCount(SETTINGS[q].grains, SETTINGS[q].butterflies);
    shore.uniforms.uSoft.value = SETTINGS[q].reflections ? 1 : 0;
    fit();
  }
  setQuality(quality);

  // weapons are built when they are first needed, or in a quiet moment before that
  const built: (Weapon | undefined)[] = [];
  let weapon: Weapon, squeezed = 1;
  function prepare(i: number) {
    built[i] ??= createWeapon(WEAPONS[i]);
    grains.prepare(built[i]);
    return built[i];
  }
  function setWeapon(i: number) {
    const next = prepare(i);
    if (weapon) scene.remove(weapon.group);
    scene.add((weapon = next).group);
    grains.setWeapon(weapon);
  }
  setWeapon(chosen);

  const made = {
    prepare, setWeapon,
    /** height of the mountains in a direction of the painted sky, both as angles */
    ridge: sky.ridge,
    /** where a direction of the painted sky is on the page, in CSS pixels */
    onPage(az: number, el: number): [number, number] {
      const a = az / squeezed, p = new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)).multiplyScalar(1000).add(camera.position).project(camera);
      return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
    },
    /** `shown` 0 takes the weapon and all that belongs to it out of the picture. `turn` is the place in the loop as an angle, 0 to 2 pi. Sea and weather follow `seconds`: a fast song must not speed them up. */
    draw(f: Frame, turn: number, seconds: number, { shown, zoom } = { shown: 1, zoom: 1 }, place = cameraOf(f)) {
      const { squeeze, tan } = aim(camera, place, width, height, covered, zoom);
      const bright = f.sky + 0.18 * f.pulse;

      squeezed = squeeze;
      weapon.update(f, seconds, shown);
      halo.position.set(f.pistol.position[0], f.pistol.position[1], -1.4);
      halo.material.opacity = Math.min(1, 0.30 * adrift(f, 8) + 0.85 * Math.sin(Math.PI * f.star)) * (1 - f.dissolve) * shown;
      halo.scale.set(8.5, 6, 1);
      grains.update(f, turn, seconds, renderer.domElement.height / 2 / tan, shown);
      tent.group.position.set(-19 / squeeze, 0, -46);
      tent.update(f.tent);
      flowers.update(f, seconds);
      trees.update(seconds, squeeze, bright);
      garden.update(f, seconds, renderer.domElement.height / 2 / tan);
      sky.update(camera, squeeze, bright, f.pulse, f.passed, f.push, f.star, seconds);
      const [x, y] = f.pistol.position, stuck = Math.max(0, 1 - (y - 0.74) / 0.8) * shown;
      heap.visible = stuck > 0;
      heap.scale.set(0.52, 0.20 * stuck, 0.42);
      const u = shore.uniforms;
      u.uSqueeze.value = squeeze; u.uBright.value = bright; u.uWave.value = f.wave; u.uLamp.value = 0.25 + 0.75 * f.tent; u.uTurn.value = ((seconds % SEA) / SEA) * Math.PI * 2;
      u.uTent.value.copy(tent.group.position);
      u.uShadow.value.set(x - 0.35 - 0.12 * y, 0.35 + 0.1 * y, 1.25 + 0.25 * y, (0.95 / (0.75 + 0.35 * y)) * (1 - 0.75 * f.dissolve) * shown);
      renderer.render(scene, camera);
    },
    /** Keeps the pistol clear of this many CSS pixels at the bottom, where the music bar is. */
    cover(pixels: number) { covered = pixels; },
    resize(w: number, h: number) { width = Math.max(1, w); height = Math.max(1, h); fit(); },
    setQuality,
    dispose() { sky.dispose(); shore.dispose(); for (const w of built) w?.dispose(); grains.dispose(); tent.dispose(); flowers.dispose(); garden.dispose(); trees.dispose(); renderer.dispose(); },
  };
  // draw everything once now, or the picture would stutter when the swarm and the splash first appear
  for (const beat of [1, 4.2, 12]) made.draw(frameAt(beat), 0, 0);
  return made;
}
