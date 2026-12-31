import { expect, test } from 'vitest';
import { nextQuality } from '../src/quality';

test.each([
  ['high', 20, 'medium'], ['medium', 27.9, 'low'], ['low', 10, 'low'],
  ['medium', 28, 'medium'], ['medium', 60, 'medium'],
] as const)('%s at %d fps becomes %s', (now, fps, next) => {
  expect(nextQuality(now, fps)).toBe(next);
});
