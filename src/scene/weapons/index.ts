/** The collection, in the order of the menu. */
import type { WeaponDesign } from './kit';
import { pistol } from './pistol';
import { precision } from './precision';
import { rifle } from './rifle';
import { shotgun } from './shotgun';
import { smg } from './smg';

export const WEAPONS: WeaponDesign[] = [rifle, pistol, precision, smg, shotgun];
