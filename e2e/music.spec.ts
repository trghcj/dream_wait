import { expect, test, type Page } from '@playwright/test';

/** A WAV file with a click on every beat. */
function clickTrack(bpm: number, seconds: number): Buffer {
  const rate = 8000, n = rate * seconds, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  const beat = (60 / bpm) * rate;
  for (let i = 0; i < n; i++) {
    const t = i % beat;
    b.writeInt16LE(Math.round(20000 * Math.sin((2 * Math.PI * 200 * t) / rate) * Math.exp(-t / (rate * 0.012))), 44 + i * 2);
  }
  return b;
}
const choose = (page: Page, name = 'click-90.wav') =>
  page.getByLabel('Choose a file').setInputFiles({ name, mimeType: 'audio/wav', buffer: clickTrack(90, 12) });
const beat = (page: Page) => page.locator('#beats').getAttribute('data-beat');
const songTime = (page: Page) => page.evaluate(() => (document.querySelector('audio') as HTMLAudioElement).currentTime);
const open = async (page: Page) => { await page.goto('/'); await page.locator('html[data-ready]').waitFor(); };

const NO_FILES = 'WebKit for Windows cannot play chosen files, not even on an empty page';

test('a chosen song plays, its beat is found, and pause stops it', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit' && process.platform === 'win32', NO_FILES);
  await open(page);
  await choose(page);
  await expect(page.locator('#song')).toHaveText('click-90.wav');
  await expect(page.locator('#bpm')).toHaveText('90 BPM', { timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect.poll(() => songTime(page)).toBeGreaterThan(0.5);
  await page.getByRole('button', { name: 'Pause' }).click();
  const at = await songTime(page);
  await page.waitForTimeout(400);
  expect(await songTime(page)).toBe(at);
});

test('bad links explain themselves while the scene keeps moving', async ({ page }) => {
  await open(page);
  const field = page.getByLabel('Song name or audio link'), message = page.getByRole('status');
  await field.fill('example.com/a.mp3');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(message).toHaveText("That doesn't look like a link. Paste the full address, starting with https://");
  await field.fill('http://example.com/a.mp3');
  await field.press('Enter');
  await expect(message).toHaveText('This site can only play https links. Try the same link with https:// or choose a file.');
  await page.route('https://songs.test/**', (r) => r.fulfill({ status: 404, body: 'gone' }));
  await field.fill('https://songs.test/a.mp3');
  await field.press('Enter');
  await expect(message).toHaveText("That link didn't play. It may not be an audio file, or the site may not allow it.");
  const before = await beat(page);
  await expect.poll(() => beat(page)).not.toBe(before);
});

test('a site that hides its samples still plays, and tapping sets the tempo', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit' && process.platform === 'win32', 'this build of WebKit loads audio past the test route');
  await page.route('https://songs.test/**', (r) => r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'access-control-allow-origin': 'https://other.test' }, body: clickTrack(90, 12) }));
  await open(page);
  await page.getByLabel('Song name or audio link').fill('https://songs.test/song.wav');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('status')).toHaveText("Playing. This site doesn't let us find the beat, so tap along with Tap tempo.");
  await expect.poll(() => songTime(page)).toBeGreaterThan(0.2);
  const tap = page.getByRole('button', { name: 'Tap tempo' });
  for (let i = 0; i < 5; i++) { await tap.click(); await page.waitForTimeout(600); }
  await expect(page.locator('#bpm')).not.toHaveText('66 BPM');
});

test('a file name is shown as plain text', async ({ page }) => {
  await open(page);
  await choose(page, '<img src=x onerror=alert(1)>.wav');
  await expect(page.locator('#song')).toHaveText('<img src=x onerror=alert(1)>.wav');
  await expect(page.locator('#song img')).toHaveCount(0);
});

test('the controls fade while a song plays, and come back', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit' && process.platform === 'win32', NO_FILES);
  await open(page);
  await choose(page);
  const bar = page.locator('#music');
  await expect(bar).toHaveCSS('opacity', '0', { timeout: 9000 });
  await page.mouse.move(300, 300);
  await page.mouse.move(320, 310);
  await expect(bar).toHaveCSS('opacity', '1');
  await expect(bar).toHaveCSS('opacity', '0', { timeout: 9000 });
  await page.keyboard.press('Tab');
  await expect(bar).toHaveCSS('opacity', '1');
});

for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
  test(`controls are labeled, big enough and on screen at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const more = page.getByRole('button', { name: 'Music', exact: true });
    expect(await more.isVisible()).toBe(height < 520);     // folded at first where it would hide the scene
    if (await more.isVisible()) await more.click();
    await page.screenshot({ path: `test-results/ui-${width}.png` });
    const small = await page.locator('#music').evaluate((bar) => [...bar.querySelectorAll<HTMLElement>('button, input, select')]
      .map((e) => ({ e, target: e.matches('[type=file]') ? e.parentElement! : e }))
      .filter(({ target }) => target.offsetParent !== null)
      .map(({ e, target }) => ({ id: e.id, h: target.getBoundingClientRect().height, name: e.getAttribute('aria-label') || (e as HTMLInputElement).labels?.[0]?.textContent || e.textContent }))
      .filter((c) => c.h < 44 || !c.name?.trim()));
    expect(small).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const box = (await page.locator('#music').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
  });
}

test('with reduced motion the scene waits, assembled, until Play', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect(await beat(page)).toBe('8');
  await page.waitForTimeout(1500);
  expect(await beat(page)).toBe('8');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => beat(page)).not.toBe('8');
});

test('without WebGL 2 there is a picture and an explanation, and music still works', async ({ page, browserName }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) { return a[0] === 'webgl2' ? null : real.apply(this, a); } as never;
  });
  await open(page);
  await expect(page.locator('#still')).toBeVisible();
  expect(await page.locator('#still').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(800);
  await expect(page.getByText("Your browser can't show the 3D scene. Try an up-to-date Chrome, Edge, Safari or Firefox.")).toBeVisible();
  if (browserName === 'webkit' && process.platform === 'win32') return;      // NO_FILES
  await choose(page);
  await expect.poll(() => songTime(page)).toBeGreaterThan(0.3);
});

test('nothing is requested from other sites', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) outside.push(r.url()); });
  await open(page);
  await page.waitForTimeout(500);
  expect(outside).toEqual([]);
});

test('a file that is not audio is called a file, not a link', async ({ page }) => {
  await open(page);
  await page.getByLabel('Choose a file').setInputFiles({ name: 'notes.wav', mimeType: 'audio/wav', buffer: Buffer.from('not a sound') });
  await expect(page.getByRole('status')).toHaveText("That file didn't play. Your browser may not support its format.");
});

const ALLOW = { 'access-control-allow-origin': '*' };
const track = (id: string, title: string, artist: string) => ({ id, title, duration: 185, is_streamable: true, user: { name: artist } });
async function fakeAudius(page: Page, tracks: object[] | null) {
  await page.route('https://api.audius.co/**', (r) => r.request().url().includes('/search?')
    ? r.fulfill(tracks ? { json: { data: tracks }, headers: ALLOW } : { status: 503, body: 'busy', headers: ALLOW })
    : r.fulfill({ contentType: 'audio/wav', headers: ALLOW, body: clickTrack(90, 12) }));
}
async function search(page: Page, words: string) {
  await page.getByLabel('Song name or audio link').fill(words);
  await page.getByRole('button', { name: 'Search' }).click();
}

test('a song is found on Audius, played, and its beat is found', async ({ page, browserName }) => {
  await fakeAudius(page, [track('aaa', 'Rain', 'Ana'), track('bbb', '<b>Sun</b>', 'Ben')]);
  await open(page);
  await search(page, 'rain');
  await expect(page.getByRole('status')).toHaveText('2 songs found. Pick one to play it.');
  await expect(page.locator('#songs b')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/results.png' });
  test.skip(browserName === 'webkit' && process.platform === 'win32', 'this build of WebKit loads audio past the test route');
  await page.getByRole('button', { name: /<b>Sun<\/b>/ }).click();
  await expect(page.locator('#song')).toHaveText('<b>Sun</b>, Ben');
  await expect(page.locator('#results')).toBeHidden();
  await expect(page.locator('#bpm')).toHaveText('90 BPM', { timeout: 20_000 });
  await expect.poll(() => songTime(page)).toBeGreaterThan(0.3);
});

test('a search without an answer, or without songs, says so', async ({ page }) => {
  const message = page.getByRole('status');
  await fakeAudius(page, null);
  await open(page);
  await search(page, 'rain');
  await expect(message).toHaveText("Audius didn't answer. Try again in a moment.");
  await page.unrouteAll();
  await fakeAudius(page, []);
  await search(page, 'qqqq');
  await expect(message).toHaveText('No songs found for “qqqq”. Try other words.');
});

for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
  test(`six songs fit at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await fakeAudius(page, Array.from({ length: 6 }, (_, i) => track(`t${i}`, 'A very long song title that goes on and on, extended mix', 'An artist with a long name')));
    await open(page);
    const more = page.getByRole('button', { name: 'Music', exact: true });
    if (await more.isVisible()) await more.click();
    await search(page, 'long');
    await expect(page.locator('#songs button')).toHaveCount(6);
    await page.screenshot({ path: `test-results/songs-${width}.png` });
    const box = (await page.locator('#music').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(await page.locator('#music').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    expect(await page.locator('#songs button').evaluateAll((all) => Math.min(...all.map((e) => e.getBoundingClientRect().height)))).toBeGreaterThanOrEqual(44);
  });
}

/** Stands in for the browser's tab picker: a click on every beat, a tab without sound, or a refusal. */
const fakeTab = (page: Page, kind: 'beat' | 'mute' | 'refused') => page.addInitScript((k) => {
  navigator.mediaDevices.getDisplayMedia = async (asked) => {
    if (typeof asked?.video === 'object' && 'frameRate' in asked.video) throw new Error('a low frame rate slows the whole window down');
    if (k === 'refused') throw new DOMException('no', 'NotAllowedError');
    const picture = document.createElement('canvas');
    picture.getContext('2d');
    const stream = picture.captureStream(1);
    if (k === 'beat') {
      const c = new AudioContext(), out = c.createMediaStreamDestination(), zero = c.currentTime + 0.2;
      Object.assign(window, { firstClick: performance.now() + 200 });
      for (let i = 0; i < 80; i++) {
        const o = c.createOscillator(), g = c.createGain(), t = zero + (i * 60) / 80;
        o.frequency.value = 180;
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); g.gain.setValueAtTime(0, t + 0.08);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.1);
      }
      stream.addTrack(out.stream.getAudioTracks()[0]);
      (window as { shared?: MediaStream }).shared = stream;
    }
    return stream;
  };
}, kind);

test('the scene follows the beat of another tab, until listening stops', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chrome and Edge can share the sound of a tab');
  await fakeTab(page, 'beat');
  await open(page);
  await page.getByRole('button', { name: 'Listen to a tab' }).click();
  await expect(page.locator('#song')).toHaveText('Another tab');
  await expect(page.locator('#bpm')).toHaveText('80 BPM', { timeout: 20_000 });
  await expect(page.getByRole('status')).toHaveText('Following the other tab. If the scene seems off, use Tap tempo.');
  await expect(page.getByLabel('Volume')).toBeDisabled();
  await page.getByRole('button', { name: 'Stop listening' }).click();
  await expect(page.locator('#song')).toHaveText('No music yet');
  expect(await page.evaluate(() => (window as { shared?: MediaStream }).shared!.getTracks().map((t) => t.readyState))).toEqual(['ended', 'ended']);
});

test('beats are shown when they are heard, also after tapping', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chrome and Edge can share the sound of a tab');
  await fakeTab(page, 'beat');
  await open(page);
  await page.getByRole('button', { name: 'Listen to a tab' }).click();
  await expect(page.locator('#bpm')).toHaveText('80 BPM', { timeout: 20_000 });
  /** the middle one of the distances, in milliseconds, from the scene's beats to the clicks */
  const late = () => page.evaluate(() => new Promise<number>((done) => {
    const strip = document.querySelector<HTMLElement>('#beats')!, first = (window as unknown as { firstClick: number }).firstClick, off: number[] = [];
    new MutationObserver((_, watch) => {
      const beats = (performance.now() - first) / 750;
      off.push((beats - Math.round(beats)) * 750);
      if (off.length < 7) return;
      watch.disconnect();
      done(off.sort((a, b) => a - b)[3]);
    }).observe(strip, { attributeFilter: ['data-beat'] });
  }));
  await page.waitForTimeout(3000);
  expect(Math.abs(await late())).toBeLessThan(60);
  // unsteady taps, on the beat
  await page.evaluate(async () => {
    const first = (window as unknown as { firstClick: number }).firstClick, from = Math.ceil((performance.now() - first) / 750) + 1;
    for (const [i, off] of [15, -20, 20, -15, 10, -10].entries()) {
      await new Promise((r) => setTimeout(r, first + (from + i) * 750 + off - performance.now()));
      document.querySelector<HTMLButtonElement>('#tap')!.click();
    }
  });
  await expect(page.getByRole('status')).toHaveText('Following your taps. Keep tapping to adjust.');
  await page.waitForTimeout(6000);
  expect(Math.abs(await late())).toBeLessThan(60);
});

test('sharing a tab without sound, or not sharing, is explained', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chrome and Edge can share the sound of a tab');
  await fakeTab(page, 'mute');
  await open(page);
  await page.getByRole('button', { name: 'Listen to a tab' }).click();
  await expect(page.getByRole('status')).toHaveText('That was shared without sound. Try again, pick a browser tab, and turn on sharing its audio.');
  await fakeTab(page, 'refused');
  await open(page);
  await page.getByRole('button', { name: 'Listen to a tab' }).click();
  await expect(page.getByRole('status')).toHaveText('No tab was shared. Pick one, and allow its sound.');
});

test('browsers that cannot listen to a tab do not offer it', async ({ page, browserName }) => {
  test.skip(browserName === 'chromium', 'this one can');
  await open(page);
  await expect(page.locator('#listen')).toBeHidden();
});
