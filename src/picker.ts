/** The menu of weapons: five radio buttons that look like small glass cards. */
import type { WeaponDesign } from './scene/weapons/kit';

export function createPicker(root: HTMLElement, weapons: Pick<WeaponDesign, 'id' | 'name' | 'kind'>[], chosen: number, onPick: (i: number) => void): void {
  root.append(...weapons.map(({ id, name, kind }, i) => {
    const card = document.createElement('label'), input = document.createElement('input'), picture = document.createElement('img'), text = document.createElement('span'), what = document.createElement('small');
    Object.assign(input, { type: 'radio', name: 'weapon', value: id, checked: i === chosen });
    Object.assign(picture, { src: `./weapons/${id}.webp`, alt: '', width: 440, height: 240 });
    text.textContent = name;
    what.textContent = kind;
    input.setAttribute('aria-label', `${name}, ${kind}`);
    input.addEventListener('change', () => { if (input.checked) onPick(i); });
    card.append(input, picture, text, what);
    return card;
  }));
  root.hidden = false;
}
