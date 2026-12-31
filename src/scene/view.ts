/** Places the camera for one frame of the loop. */
import type { PerspectiveCamera } from 'three';
import type { Frame } from '../timeline';

const FOV = 38, TARGET_Y = 2.12;
/** half the width that must stay in view on a narrow screen */
const HALF_WIDTH = 1.95;
/** where the camera rests. The angle of view is set for here and then kept, or the background would stretch as it moves in */
const REST = 8.4;
/** the floating parts fill this height, around this middle; it has to fit above the music bar */
const TALL = 4.5, MIDDLE = 2.32;

export interface View {
  /** how far the background is pressed together, so mountains and sun both stay in view on a narrow screen */
  squeeze: number;
  /** tangent of half the vertical angle of view */
  tan: number;
}

/** `covered` is the height in pixels hidden behind the music bar: the view zooms out and moves up to clear it. */
export function aim(camera: PerspectiveCamera, at: Frame['camera'], width: number, height: number, covered: number): View {
  const { azimuth, elevation, distance } = at, aspect = width / height;
  const wide = Math.max(Math.tan((FOV * Math.PI) / 360), HALF_WIDTH / (REST * aspect));
  const free = Math.max(height * 0.3, height - covered);
  const tan = covered > 0 ? Math.max(wide, (TALL * height) / (free * 2 * REST)) : wide;
  const pixels = height / (2 * tan * REST);                      // for one unit at the pistol
  const lift = covered > 0 ? Math.max(0, covered / 2 - (MIDDLE - TARGET_Y) * pixels) : 0;
  camera.fov = (Math.atan(tan) * 360) / Math.PI;
  camera.aspect = aspect;
  camera.position.set(Math.sin(azimuth) * Math.cos(elevation) * distance, TARGET_Y + Math.sin(elevation) * distance, Math.cos(azimuth) * Math.cos(elevation) * distance);
  camera.lookAt(0, TARGET_Y, 0);
  camera.setViewOffset(width, height, 0, lift, width, height);    // also updates the projection
  camera.updateMatrixWorld();
  return { tan, squeeze: Math.min(2.1, Math.max(1, 0.5 / (wide * aspect))) };
}
