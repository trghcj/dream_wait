/** Takes the small pictures for the menu, public/weapons/*.webp, from the real models. Run with `node tools/shoot-weapons.mjs`. */
import * as THREE from 'three';
import { mirrorSky } from '../src/scene';
import { createWeapon } from '../src/scene/weapon';
import { WEAPONS } from '../src/scene/weapons';
import { frameAt } from '../src/timeline';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), camera = new THREE.PerspectiveCamera(20, 440 / 240, 0.1, 100);
renderer.setSize(880, 480, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.5;
const pictures: Record<string, string> = {};
for (const design of WEAPONS) {
  const scene = new THREE.Scene(), weapon = createWeapon(design), moon = new THREE.DirectionalLight(0xdfe0ff, 4), fill = new THREE.DirectionalLight(0xffffff, 4);
  scene.environment = mirrorSky(renderer);
  moon.position.set(5, 6, -2);
  fill.position.set(-3, 4, 7);
  const f = frameAt(9.9);
  f.pistol = { position: [0, 0, 0], rotation: [0, 0, 0] };
  weapon.update(f, 0);
  weapon.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(weapon.group), middle = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const away = Math.max(size.x / (440 / 240), size.y) / 2 / Math.tan((10 * Math.PI) / 180) * 1.10 + size.z;
  camera.position.set(middle.x - away * 0.10, middle.y + away * 0.05, away);
  camera.lookAt(middle.x, middle.y, 0);
  scene.add(weapon.group, moon, fill);
  renderer.render(scene, camera);
  const small = Object.assign(document.createElement('canvas'), { width: 440, height: 240 });
  small.getContext('2d')!.drawImage(renderer.domElement, 0, 0, 440, 240);
  pictures[design.id] = small.toDataURL('image/webp', 0.9);
}
Object.assign(window, { pictures });
