/**
 * Looking around by hand while the weapon is hidden: drag with the mouse or a finger, pinch, mouse wheel, and the keys + - 0.
 * It listens only from the call until the function it returns is called.
 */
import type { Look } from './look';

export const STEP = 1.3;
export interface Hands {
  look: Look;
  /** the angle that one CSS pixel covers now */
  perPixel(): number;
  /** after the zoom or the place has changed */
  changed(): void;
}

export function explore({ look, perPixel, changed }: Hands): () => void {
  const page = document.documentElement, end = new AbortController(), { signal } = end;
  const down = new Map<number, { x: number; y: number }>();
  const apart = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const grip = () => page.classList.toggle('dragging', down.size > 0);
  page.classList.add('exploring');

  window.addEventListener('pointerdown', (e) => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || down.size === 2 || !(e.target instanceof Element) || e.target.closest('#view, #weapons')) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { page.setPointerCapture(e.pointerId); } catch { /* already lifted */ }       // so it goes on outside the window, and no button is pressed at the end
    grip();
  }, { signal });
  window.addEventListener('pointermove', (e) => {
    const last = down.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y, two = down.size === 2, before = two ? apart() : 0;
    Object.assign(last, { x: e.clientX, y: e.clientY });
    // the land follows the hand; with two fingers, the point between them
    const angle = perPixel() / down.size;
    look.turnBy(dx * angle, -dy * angle);
    if (two && before > 20) look.zoomBy(apart() / before);
    changed();
  }, { signal });
  const lift = (e: PointerEvent) => { if (down.delete(e.pointerId)) grip(); };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) window.addEventListener(name, lift, { signal });
  window.addEventListener('blur', () => { down.clear(); grip(); }, { signal });

  // with Ctrl or Cmd these belong to the browser, which zooms the whole page
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) return;
    const pixels = e.deltaY * (e.deltaMode === 0 ? 1 : 33);
    look.zoomBy(Math.exp(-Math.min(120, Math.max(-120, pixels)) * 0.0016));
    changed();
  }, { passive: true, signal });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') look.zoomBy(STEP);
    else if (e.key === '-' || e.key === '_') look.zoomBy(1 / STEP);
    else if (e.key === '0') look.reset();
    else return;
    changed();
  }, { signal });

  return () => {
    end.abort();
    for (const id of down.keys()) if (page.hasPointerCapture(id)) page.releasePointerCapture(id);
    page.classList.remove('exploring', 'dragging');
  };
}
