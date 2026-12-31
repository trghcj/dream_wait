/** The small glass buttons: hide the weapon, hide the menu, and zoom while the weapon is away. They also start and end looking around by hand. */
import { explore, STEP } from './explore';
import type { Look } from './look';

/** `perPixel` is the angle that one pixel covers. `onShow` runs just before a hidden weapon comes back. Returns a function that brings the buttons up to date. */
export function createControls(root: HTMLElement, menu: HTMLElement, look: Look, perPixel: () => number, onShow: () => void): () => void {
  const button = (name: string) => root.querySelector<HTMLButtonElement>(`[data-do=${name}]`)!;
  const weapon = button('weapon'), choose = button('menu'), closer = button('in'), away = button('out'), reset = button('reset'), zoom = root.querySelector<HTMLElement>('.zoom')!;
  const say = (b: HTMLButtonElement, text: string) => { b.querySelector('span')!.textContent = text; b.title = text; };
  let stop: (() => void) | null = null;
  function refresh() {
    if (look.hidden) stop ??= explore({ look, perPixel, changed: refresh });
    else stop = stop?.() ?? null;
    say(weapon, look.hidden ? 'Show weapon' : 'Hide weapon');
    weapon.classList.toggle('off', look.hidden);
    say(choose, look.menu ? 'Hide menu' : 'Show menu');
    choose.classList.toggle('off', !look.menu);
    choose.setAttribute('aria-expanded', String(look.menu));
    menu.classList.toggle('away', !look.menu);
    zoom.classList.toggle('away', !look.hidden);
    // not `disabled`: that would drop the keyboard's place on the page
    for (const [b, end] of [[closer, look.atMost], [away, look.atLeast], [reset, look.atRest]] as const) b.setAttribute('aria-disabled', String(end));
  }
  const act = (change: () => void) => () => { change(); refresh(); };
  weapon.addEventListener('click', act(() => { if (look.hidden) { onShow(); look.show(); } else look.hide(); }));
  choose.addEventListener('click', act(() => look.toggleMenu()));
  closer.addEventListener('click', act(() => look.zoomBy(STEP)));
  away.addEventListener('click', act(() => look.zoomBy(1 / STEP)));
  reset.addEventListener('click', act(() => look.reset()));
  refresh();
  root.hidden = false;
  return refresh;
}
