/**
 * The title rises from behind the mountains. It is the real heading all the time: while it is far away it is made small
 * and cut along the outline of the ridge, then it comes over the mountains to its own place, and nothing is left on it.
 */
export interface Land {
  /** height of the mountains in a direction, as angles */
  ridge(az: number): number;
  /** where a direction is on the page */
  onPage(az: number, el: number): [number, number];
}
/** seconds: the rise, when it starts to come nearer, how long that takes, and when the small line follows */
export const RISE = 4.6, NEARER = 3.7, COME = 3.6, LINE = 6.7, END = 8.4;
const smooth = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** where it comes up, left of the weapon: on wide and on narrow screens */
const PLACES = [-0.31, -0.35];

export function raiseTitle(header: HTMLElement, land: Land): (now: number) => boolean {
  const heading = header.querySelector('h1')!, subtitle = header.querySelector('p')!;
  let t = 0, last = -1;
  for (let i = 0; i < 7; i++) {
    const petal = document.createElement('i');
    petal.style.setProperty('--n', String(i));
    header.append(petal);
  }
  header.classList.add('arriving');

  return (now) => {
    // its own clock: the first pictures can take seconds, and nobody should miss the beginning
    if (last >= 0) t += Math.min(now - last, 0.25);
    last = now;
    if (t >= END) {
      header.classList.remove('arriving', 'near');
      header.style.transform = header.style.clipPath = header.style.opacity = '';
      header.style.removeProperty('--light');
      header.querySelectorAll('i').forEach((p) => p.remove());
      return false;
    }
    const left = header.offsetLeft, top = header.offsetTop, wide = heading.offsetWidth, tall = subtitle.offsetTop || header.offsetHeight;
    const narrow = innerWidth * 4 <= innerHeight * 5, az = PLACES[+narrow], x = Math.max(land.onPage(az, 0.1)[0], left + wide * 0.25);       // the camera may turn away meanwhile, but it stays on the page
    // the outline of the land across the page
    const step = 0.006, outline: [number, number][] = [];
    for (let a = az - 0.42; a < az + 0.42; a += step) outline.push(land.onPage(a, land.ridge(a)));
    const over = (half: number) => Math.min(...outline.filter(([px]) => Math.abs(px - x) <= half + 4).map(([, py]) => py), innerHeight);
    const free = over(wide * 0.2), far = Math.min(0.5, Math.max(0.16, (free - 26) / tall)), high = over((wide * far) / 2) - 10;

    const up = smooth(t / RISE), near = smooth((t - NEARER) / COME);
    const small = far * Math.pow(2.4, up - 1), scale = small * Math.pow(1 / far, near);
    const bottom = mix(over((wide * far) / 5) + tall * far * 0.62, high, up);
    const px = mix(x - (wide * small) / 2, left, near), py = mix(bottom - tall * small, top, near);
    header.style.transform = `translate(${(px - left).toFixed(2)}px, ${(py - top).toFixed(2)}px) scale(${scale.toFixed(4)})`;
    header.style.opacity = (mix(0.45, 1, smooth(t / (RISE * 0.8))) * (narrow ? 1 - 0.85 * Math.sin(Math.PI * near) ** 2 : 1)).toFixed(3);       // upright, its way down passes the weapon: like mist
    header.style.setProperty('--light', (Math.sin(Math.PI * Math.min(1, t / (NEARER + COME))) ** 1.5).toFixed(3));
    header.style.clipPath = near > 0 ? '' : `polygon(${[[-4000, -4000], ...outline, [outline.at(-1)![0], -4000]]
      .map(([a, b], i) => (i === 0 ? [outline[0][0], -4000] : [a, b])).map(([a, b]) => `${((a - px) / scale).toFixed(1)}px ${((b - py) / scale).toFixed(1)}px`).join(',')})`;
    header.classList.toggle('near', t > LINE);
    return true;
  };
}
