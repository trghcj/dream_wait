import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { createWeapon, MOST } from '../src/scene/weapon';
import { WEAPONS } from '../src/scene/weapons';
import { frameAt } from '../src/timeline';

test('there are five weapons, and each comes together in its own way', () => {
  expect(WEAPONS).toHaveLength(5);
  for (const key of ['id', 'name', 'kind', 'path'] as const) expect(new Set(WEAPONS.map((w) => w[key])).size).toBe(5);
});

describe.each(WEAPONS)('$name', (design) => {
  const weapon = createWeapon(design);
  const boxes = (beat: number) => {
    const f = frameAt(beat);
    f.pistol = { position: [0, 0, 0], rotation: [0, 0, 0] };
    f.pulse = 0;
    weapon.update(f, 0);
    return design.pieces.map((_, i) => {
      const box = new THREE.Box3();
      for (const p of weapon.parts) if (p.piece === i) box.expandByObject(p.mesh);
      return box;
    });
  };
  test('something joins on every beat from 4 to 8, with a light at that place', () => {
    expect(design.pieces.length).toBeLessThanOrEqual(MOST);
    const joins = design.pieces.map((p) => p.joins);
    for (const beat of [4, 5, 6, 7, 8]) {
      expect(joins).toContain(beat);
      expect(design.sparks[beat]).toHaveLength(3);
    }
  });
  test('all pieces are home when it is whole, and touch another one', () => {
    const whole = boxes(9);
    for (const m of weapon.matrices.slice(0, design.pieces.length)) m.elements.forEach((v, i) => expect(v).toBeCloseTo(i % 5 ? 0 : 1, 5));
    whole.forEach((a, i) => expect(whole.some((b, j) => i !== j && a.intersectsBox(b)), `piece ${i}`).toBe(true));
  });
  test('the pieces are clearly apart on beat 3, and near enough to be seen', () => {
    const whole = boxes(9), apart = boxes(3), at = (b: THREE.Box3) => b.getCenter(new THREE.Vector3());
    design.pieces.forEach((p, i) => {
      if (p.joins && !p.wings) expect(at(whole[i]).distanceTo(at(apart[i])), `piece ${i}`).toBeGreaterThan(0.25);
      if (p.wings) expect(apart[i].max.z - whole[i].max.z).toBeGreaterThan(0.4);
      expect(Math.abs(at(apart[i]).x)).toBeLessThan(2.4);
      expect(Math.abs(at(apart[i]).y)).toBeLessThan(2.2);
    });
  });
});
