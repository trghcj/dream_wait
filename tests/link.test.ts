import { expect, test } from 'vitest';
import { checkLink } from '../src/link';

test('a direct link is accepted and named after its file', () => {
  expect(checkLink('  https://a.com/x/my%20song.mp3?k=1 ')).toEqual({ ok: true, url: 'https://a.com/x/my%20song.mp3?k=1', name: 'my song.mp3' });
});
test('a link without an ending is accepted: the browser decides if it can play it', () => {
  expect(checkLink('https://radio.example/live')).toMatchObject({ ok: true, name: 'live' });
  expect(checkLink('https://radio.example/')).toMatchObject({ ok: true, name: 'radio.example' });
});
test('a badly escaped name does not break anything', () => {
  expect(checkLink('https://a.com/100%.mp3')).toMatchObject({ ok: true, name: '100%.mp3' });
});
test('http is called out, everything else is not a link', () => {
  expect(checkLink('http://a.com/a.mp3')).toEqual({ ok: false, reason: 'insecure' });
  for (const t of ['hello', '', 'javascript:alert(1)', 'file:///c:/a.mp3', 'https://']) expect(checkLink(t)).toEqual({ ok: false, reason: 'invalid' });
});
