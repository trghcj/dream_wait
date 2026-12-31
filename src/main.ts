import './style.css';
import { analyseAudio, Player } from './player';
import { nextQuality, type Quality } from './quality';
import { createScene } from './scene';
import { frameAt, LOOP_BEATS } from './timeline';
import { createUi } from './ui';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ?beat=8 holds the loop there, for pictures and checks
const asked = new URLSearchParams(location.search).get('beat');
const frozen = asked === null || !Number.isFinite(Number(asked)) ? null : Number(asked);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const player = new Player(get<HTMLAudioElement>('audio'), analyseAudio, calm ? { moving: false, beat: 8 } : {});
let quality: Quality = 'medium', automatic = true;
let scene: Awaited<ReturnType<typeof createScene>> | null = null;
let speed = { since: 0, frames: 0 }, smooth = 0, retried = false;
const ui = createUi(document.body, player, (q) => {
  automatic = q === 'auto';
  quality = q === 'auto' ? 'medium' : q;
  scene?.setQuality(quality);
  speed = { since: 0, frames: 0 };
});

const resize = () => scene?.resize(window.innerWidth, window.innerHeight);

/** Starts the 3D scene, and starts it afresh when the browser has dropped its graphics, as phones do in the background. */
async function build(): Promise<void> {
  const canvas = get<HTMLCanvasElement>('scene'), wanted = quality;
  try {
    const made = await createScene(canvas, wanted);
    if (quality !== wanted) made.setQuality(quality);       // changed while loading
    scene = made;
    resize();
  } catch (e) {
    console.info('The 3D scene could not start:', e);
    canvas.hidden = true;
    get<HTMLImageElement>('still').src = './still.jpg';
    get('still').hidden = get('unsupported').hidden = false;
    return;
  }
  canvas.addEventListener('webglcontextrestored', () => {
    scene?.dispose();
    scene = null;
    canvas.replaceWith(canvas.cloneNode());
    void build();
  }, { once: true });
}
window.addEventListener('resize', resize);
await build();

/** Steps the quality down when the picture stays slow. Gaps from a hidden tab do not count. */
function watchSpeed(now: number, gap: number) {
  if (!automatic || !scene || gap > 0.5 || speed.since === 0) {
    speed = { since: now, frames: 0 };
    return;
  }
  speed.frames++;
  const seconds = now - speed.since;
  if (seconds < 3) return;
  const next = nextQuality(quality, speed.frames / seconds);
  // a slowdown may have come from something else: when all is smooth again, try the better picture once more
  smooth = quality === 'low' && next === quality && speed.frames / seconds > 50 ? smooth + 1 : 0;
  if (smooth >= 4 && !retried) {
    retried = true;
    scene.setQuality((quality = 'medium'));
  } else if (next !== quality) scene.setQuality((quality = next));
  speed = { since: now, frames: 0 };
}

/** seconds the scene has been moving, for the sea and the weather */
let moving = 0, shown = NaN;
let last = 0, covered = -1;
function step(ms: number) {
  const now = ms / 1000, gap = now - last;
  last = now;
  const position = frozen ?? player.position(now);
  const beat = ((position % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS;
  ui.beat(position);
  if (scene) {
    // make room for the bar, and drift back to the middle when it fades
    const room = ui.covered();
    covered = covered < 0 || calm ? room : covered + (room - covered) * (1 - Math.exp(-Math.min(gap, 0.1) * 3));
    scene.cover(covered);
    if (frozen !== null) moving = (beat * 60) / 66;
    else if (position !== shown) moving += Math.min(gap, 0.1);
    shown = position;
    watchSpeed(now, gap);     // before drawing: a new quality clears the canvas
    scene.draw(frameAt(beat), (beat / LOOP_BEATS) * Math.PI * 2, moving);
  }
  document.documentElement.dataset.ready = '1';
  requestAnimationFrame(step);
}
requestAnimationFrame(step);
