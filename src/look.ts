/**
 * What the visitor chose to see: the weapon, the menu, how close, and from where. Everything goes over smoothly.
 * The camera has two states: it follows the loop, or, while the weapon is hidden, it is held and only hands move it.
 */
import type { Frame } from './timeline';

export type Pose = Frame['camera'];
/** how far it may be raised and lowered by hand, as angles: above the tips of the reeds, and never only sand or only sky */
export const LOWEST = -0.1, HIGHEST = 0.16;
export const CLOSEST = 2.2, FARTHEST = 0.7;       // closer, the painted mountains get coarse; further, the flower beds end
const FADE = 0.9, BACK = 2, HAND = 14, GLIDE = 3.5;                                     // seconds
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

export class Look {
  hidden = false;
  menu = true;
  /** 0 the weapon is gone, 1 it is there */
  shown = 1;
  /** above 1 is closer */
  zoom = 1;
  private goal = 1;
  /** where the camera is, and while hands move it: where it was taken over, and where it is going */
  private pose: Pose | null = null;
  private held: Pose | null = null;
  private pace = HAND;
  private aim = { azimuth: 0, elevation: 0 };
  /** the way back to the loop: from where, and how much of it is done */
  private from: Pose | null = null;
  private back = 1;
  private fade = 1;
  private reopen = true;
  /** `calm` is for those who asked for less motion: no ways, only results */
  constructor(private calm = false) {}

  hide(): void {
    if (this.hidden) return;
    this.hidden = true;
    this.reopen = this.menu;
    this.menu = false;
    if (this.pose) this.hold(this.pose);
  }
  show(): void {
    if (!this.hidden) return;
    this.hidden = false;
    this.menu ||= this.reopen;
    this.goal = 1;
    this.from = this.pose;
    this.held = null;
    this.back = 0;
  }
  private hold(pose: Pose): void {
    this.held = pose;
    this.aim = { azimuth: pose.azimuth, elevation: pose.elevation };
  }
  toggleMenu(): void { this.menu = !this.menu; }

  /** only while the weapon is hidden: it needs the usual view */
  zoomBy(factor: number): void { if (this.hidden) this.goal = clamp(this.goal * factor, FARTHEST, CLOSEST); }
  /** turns the camera around the middle of the scene, by angles; only while the weapon is hidden */
  turnBy(azimuth: number, elevation: number): void {
    this.pace = HAND;
    this.aim.azimuth += azimuth;
    this.aim.elevation += elevation;
  }
  /** back to where the camera was when it was taken over */
  reset(): void {
    this.goal = 1;
    this.pace = GLIDE;
    if (this.held) this.hold(this.held);
  }
  get atMost(): boolean { return this.goal > CLOSEST * 0.999; }
  get atLeast(): boolean { return this.goal < FARTHEST * 1.001; }
  get atRest(): boolean { return this.goal === 1 && (!this.held || (this.aim.azimuth === this.held.azimuth && this.aim.elevation === this.held.elevation)); }

  /** Where the camera is now. `auto` is its place in the loop; `side` is how far it may turn away before the painting ends. */
  steer(auto: Pose, gap: number, side: number): Pose {
    if (this.hidden) {
      if (!this.held) this.hold(auto);
      const last = this.pose ?? auto, k = this.calm ? 1 : 1 - Math.exp(-this.pace * gap), { aim, held } = this;
      const far = Math.max(side, Math.abs(held!.azimuth)), low = Math.min(LOWEST, held!.elevation), high = Math.max(HIGHEST, held!.elevation);
      aim.azimuth = clamp(aim.azimuth, -far, far);
      aim.elevation = clamp(aim.elevation, low, high);
      // to the limit itself, not only toward it: zooming out can bring it closer
      const go = (from: number, to: number) => (Math.abs(to - from) < 1e-6 ? to : from + (to - from) * k);
      return (this.pose = { azimuth: clamp(go(last.azimuth, aim.azimuth), -far, far), elevation: go(last.elevation, aim.elevation), distance: held!.distance });
    }
    this.back = this.calm ? 1 : Math.min(1, this.back + Math.min(gap, 0.25) / BACK);
    if (this.back === 1 || !this.from) return (this.pose = auto);
    const k = this.back * this.back * (3 - 2 * this.back), { from } = this, mix = (a: number, b: number) => a * (1 - k) + b * k;
    return (this.pose = { azimuth: mix(from.azimuth, auto.azimuth), elevation: mix(from.elevation, auto.elevation), distance: mix(from.distance, auto.distance) });
  }

  /** `gap` is the time since the last picture, in seconds */
  step(gap: number): void {
    this.fade = clamp(this.fade + (this.hidden ? -1 : 1) * (this.calm ? 1 : Math.min(gap, 0.25) / FADE), 0, 1);
    this.shown = this.fade * this.fade * (3 - 2 * this.fade);
    this.zoom *= (this.goal / this.zoom) ** (this.calm ? 1 : 1 - Math.exp(-4 * Math.min(gap, 0.25)));
    if (Math.abs(this.zoom / this.goal - 1) < 1e-4) this.zoom = this.goal;
  }
}
