import './style.css';
import { Change } from './change';
import { createControls } from './controls';
import { Look } from './look';
import { createPicker } from './picker';
import { analyseAudio, Player } from './player';
import { nextQuality, type Quality } from './quality';
import { cameraOf, createScene } from './scene';
import { lens } from './scene/view';
import { WEAPONS } from './scene/weapons';
import { frameAt, LOOP_BEATS } from './timeline';
import { raiseTitle } from './title';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ?beat=8 holds the loop there, for pictures and checks
const query = new URLSearchParams(location.search), asked = query.get('beat');
const frozen = asked === null || !Number.isFinite(Number(asked)) ? null : Number(asked);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?weapon=wisp starts with that one
const change = new Change(Math.max(0, WEAPONS.findIndex((w) => w.id === query.get('weapon'))));
const look = new Look(calm);

const player = new Player(get<HTMLAudioElement>('audio'), analyseAudio, calm ? { moving: false, beat: 8 } : {});
let quality: Quality = 'medium';
let scene: Awaited<ReturnType<typeof createScene>> | null = null;
let onStage = -1;
let speed = { since: 0, frames: 0 }, smooth = 0, retried = false;

const resize = () => scene?.resize(window.innerWidth, window.innerHeight);

/** Starts the 3D scene, and starts it afresh when the browser has dropped its graphics, as phones do in the background. */
async function build(): Promise<void> {
  const canvas = get<HTMLCanvasElement>('scene'), wanted = quality;
  try {
    const shows = change.weapon, made = await createScene(canvas, wanted, shows);
    onStage = shows;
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
let title: ReturnType<typeof raiseTitle> | null = null;
if (scene) {
  const still = calm || frozen !== null, time = () => performance.now() / 1000;
  // once it is out of sight it comes back in pieces and is put together again; before that it only fades back
  const refresh = createControls(get('view'), get('weapons'), look, () => (2 * lens(window.innerWidth, window.innerHeight, 0, look.zoom).tan) / window.innerHeight, () => { if (!still && look.shown === 0) change.enter(time()); });
  createPicker(get('weapons'), WEAPONS, change.weapon, (i) => {
    if (still) change.set(i);
    else if (look.shown === 0) change.enter(time(), i);
    else change.ask(i, time());
    look.show();            // choosing one means wanting to see it
    refresh();
  });
  // build the others one by one while nothing else is going on
  WEAPONS.forEach((_, i) => setTimeout(() => scene?.prepare(i), 9000 + 1500 * i));
  if (!calm && frozen === null) title = raiseTitle(document.querySelector('header')!, { ridge: (az) => scene!.ridge(az), onPage: (az, el) => scene!.onPage(az, el) });
}

/** Steps the quality down when the picture stays slow. Gaps from a hidden tab do not count. */
function watchSpeed(now: number, gap: number) {
  if (!scene || gap > 0.5 || speed.since === 0) {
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
let last = 0;
function step(ms: number) {
  const now = ms / 1000, gap = now - last;
  last = now;
  const position = frozen ?? player.position(now);
  if (scene) {
    const f = calm || frozen !== null ? frameAt(position) : change.frame(now, position), { beat } = f;
    if (change.weapon !== onStage) scene.setWeapon((onStage = change.weapon));
    if (frozen !== null) moving = (beat * 60) / 66;
    else if (position !== shown) moving += Math.min(gap, 0.1);
    shown = position;
    watchSpeed(now, gap);     // before drawing: a new quality clears the canvas
    look.step(gap);
    const place = look.steer(cameraOf(f), gap, lens(window.innerWidth, window.innerHeight, 0, look.zoom).side);
    scene.draw(f, (beat / LOOP_BEATS) * Math.PI * 2, moving, look, place);
  }
  if (title && scene && !title(now)) title = null;
  document.documentElement.dataset.ready = '1';
  requestAnimationFrame(step);
}
requestAnimationFrame(step);
