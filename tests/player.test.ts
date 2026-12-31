import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { analyseAudio, Player, type Analyse } from '../src/player';
import type { Tempo } from '../src/tempo';

/** Stands in for the browser's <audio>: same members, no sound. */
class FakeAudio extends EventTarget {
  src = ''; currentTime = 0; duration = NaN; volume = 1; paused = true;
  play() { this.paused = false; this.dispatchEvent(new Event('play')); return Promise.resolve(); }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  load() { this.currentTime = 0; }
  ready(duration: number) { this.duration = duration; this.dispatchEvent(new Event('loadedmetadata')); }
  end() { this.paused = true; this.currentTime = this.duration; this.dispatchEvent(new Event('ended')); }
}
const song = (name: string) => ({ url: `https://a.com/${name}`, name });
const setup = (analyse: Analyse = async () => null) => {
  const audio = new FakeAudio();
  return { audio, player: new Player(audio as unknown as HTMLAudioElement, analyse) };
};

describe('without a song', () => {
  test('the loop runs at 66 BPM', () => {
    const { player } = setup();
    expect(player.position(60) - player.position(0)).toBeCloseTo(66);
  });
});

describe('tempo', () => {
  test('a found beat sets the speed of the loop', async () => {
    const { audio, player } = setup(async () => ({ bpm: 90, offset: 0.5 }));
    await player.load(song('a.mp3'));
    await player.toggle();
    expect(player.state).toMatchObject({ name: 'a.mp3', tempoState: 'found', playing: true });
    audio.currentTime = 1; const a = player.position(1);
    audio.currentTime = 3; const b = player.position(3);
    expect(b - a).toBeCloseTo(3);                       // 2 s at 90 BPM
    expect(((b - (3 - 0.5) * 1.5) % 1 + 1) % 1).toBeCloseTo(0);   // and on the beat
  });
  test.each([['blocked', 'blocked'], [null, 'unclear']] as const)('%s leaves the song playable at 66 BPM', async (result, state) => {
    const { audio, player } = setup(async () => result);
    await player.load(song('a.mp3'));
    await player.toggle();
    expect(player.state).toMatchObject({ tempoState: state, playing: true });
    expect(player.state.tempo.bpm).toBe(66);
    expect(audio.paused).toBe(false);
  });
  test('four taps set the tempo', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3'));
    await player.toggle();
    for (const t of [1, 1.75, 2.5, 3.25]) { audio.currentTime = t; player.tap(); }
    expect(player.state.tempoState).toBe('tapped');
    expect(player.state.tempo.bpm).toBeCloseTo(80);
  });
  test('taps near the tempo that was found only move the beat', async () => {
    const { audio, player } = setup(async () => ({ bpm: 80.4, offset: 0 }));
    await player.load(song('a.mp3'));
    for (const t of [1, 1.76, 2.49, 3.25]) { audio.currentTime = t; player.tap(); }
    expect(player.state.tempo.bpm).toBe(80.4);
    expect(player.state.tempo.offset).toBeCloseTo(3.25, 1);
  });
  test('an analysis that finishes after tapping does not undo the taps', async () => {
    let finish!: (t: Tempo) => void;
    const { audio, player } = setup(() => new Promise((r) => { finish = r; }));
    const loading = player.load(song('a.mp3'));
    for (const t of [1, 1.75, 2.5, 3.25]) { audio.currentTime = t; player.tap(); }
    finish({ bpm: 70, offset: 0 });
    await loading;
    expect(player.state.tempo.bpm).toBeCloseTo(80);
  });
});

describe('playing', () => {
  test('time between audio updates is filled in, so motion stays smooth', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3'));
    await player.toggle();
    audio.currentTime = 5; const a = player.position(10);
    expect(player.position(10.1) - a).toBeCloseTo(0.11);
  });
  test('pausing holds the scene still', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3'));
    await player.toggle();
    audio.currentTime = 5; player.position(10);
    await player.toggle();
    expect(player.state.playing).toBe(false);
    expect(player.position(20)).toBeCloseTo(player.position(12));
  });
  test('at the end it starts over from the start point, and the scene moves half a beat at most', async () => {
    const { audio, player } = setup(async () => ({ bpm: 73, offset: 0.2 }));
    await player.load(song('a.mp3'));
    audio.ready(180); player.setStart(20);
    await player.toggle();
    audio.currentTime = 180; const before = player.position(180);
    audio.end();
    expect(audio.currentTime).toBe(20);
    expect(audio.paused).toBe(false);
    expect(Math.abs(player.position(180) - before)).toBeLessThanOrEqual(0.5);
  });
  test('a start point past the end is pulled back', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3'));
    audio.ready(30); player.setStart(500);
    expect(player.state.start).toBe(29);
  });
  test('a start point kept from a longer song is pulled back too', async () => {
    const { audio, player } = setup();
    await player.load(song('long.mp3')); audio.ready(300); player.setStart(200);
    await player.load(song('short.mp3')); audio.ready(30);
    expect(player.state.start).toBe(29);
  });
});

describe('listening to another tab', () => {
  const live = () => ({ name: 'Another tab', clock: 0, stopped: 0, tapped: [] as Tempo[], follow(t: Tempo) { this.tapped.push(t); }, time() { return this.clock; }, stop() { this.stopped++; } });
  test('the scene settles on the beat it hears', () => {
    const { player } = setup(), tab = live();
    player.listen(tab);
    expect(player.state).toMatchObject({ name: 'Another tab', live: true, playing: true, tempoState: 'finding' });
    player.heard({ bpm: 90, offset: 0.25 });
    expect(player.state.tempoState).toBe('live');
    let at = 0;
    for (let t = 0; t < 10; t += 1 / 60) { tab.clock = t; at = player.position(100 + t); }
    const off = (tab.clock - 0.25) * 1.5 - at;
    expect(Math.abs(off - Math.round(off))).toBeLessThan(0.03);
  });
  test('it takes the place of a song, whose late pause changes nothing', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3')); await player.toggle();
    player.listen(live());
    expect(audio.paused).toBe(true);
    audio.dispatchEvent(new Event('pause'));
    expect(player.state.playing).toBe(true);
  });
  test('pause holds the scene, taps win over listening', () => {
    const { player } = setup(), tab = live();
    player.listen(tab);
    player.position(1); void player.toggle();
    expect(player.position(9)).toBe(player.position(5));
    void player.toggle();
    for (const t of [1, 1.75, 2.5, 3.25]) { tab.clock = t; player.tap(); }
    player.heard({ bpm: 60, offset: 0 });
    expect(player.state.tempo.bpm).toBeCloseTo(80);
  });
  test('after tapping, the sound keeps the scene on the tapped beat', () => {
    const { player } = setup(), tab = live();
    player.listen(tab);
    for (const t of [1, 1.75, 2.5, 3.25]) { tab.clock = t; player.tap(); }
    expect(tab.tapped).toEqual([{ bpm: expect.closeTo(80), offset: expect.closeTo(3.25) }]);
    player.heard({ bpm: 80.6, offset: 1.02 });
    expect(player.state).toMatchObject({ tempoState: 'tapped', tempo: { bpm: 80.6, offset: 1.02 } });
    player.heard({ bpm: 80.6, offset: 1.02 + 30 / 80.6 });       // the off-beat, from a look before the taps
    expect(player.state.tempo.offset).toBe(1.02);
    player.heard('unclear');
    expect(player.state.tempoState).toBe('tapped');
    player.heard('silent');                                       // the song is over: the next one is found afresh
    player.heard({ bpm: 100, offset: 0 });
    expect(player.state).toMatchObject({ tempoState: 'live', tempo: { bpm: 100 } });
  });
  test.each(['silent', 'unclear'] as const)('%s keeps the scene moving', (what) => {
    const { player } = setup();
    player.listen(live()); player.heard(what);
    expect(player.state.tempoState).toBe(what === 'silent' ? 'silent' : 'unclear');
    const from = player.position(1);
    expect(player.position(1.1) - from).toBeCloseTo(0.11);
  });
  test('a song, or the end of sharing, stops it', async () => {
    const { player } = setup(), one = live(), two = live();
    player.listen(one);
    await player.load(song('a.mp3'));
    expect(one.stopped).toBe(1);
    expect(player.state).toMatchObject({ live: false, name: 'a.mp3' });
    player.listen(two); player.stopListening();
    expect(two.stopped).toBe(1);
    expect(player.state).toMatchObject({ live: false, name: null, moving: true, playing: false });
    player.stopListening();
    expect(two.stopped).toBe(1);
  });
});

describe('loading', () => {
  test('a song that cannot play is reported, and the scene keeps moving', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3'));
    audio.dispatchEvent(new Event('error'));
    expect(player.state).toMatchObject({ loadError: true, name: null, playing: false });
    expect(player.position(6) - player.position(5)).toBeCloseTo(1.1);
  });
  test('a refused play is reported as stopped, not as playing', async () => {
    const { audio, player } = setup();
    await player.load(song('a.mp3'));
    audio.play = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    await player.toggle();
    expect(player.state.playing).toBe(false);
  });
  test('the last song added wins', async () => {
    const answers: ((t: Tempo) => void)[] = [];
    const { audio, player } = setup(() => new Promise((r) => answers.push(r)));
    const first = player.load(song('first.mp3')), second = player.load(song('second.mp3'));
    answers[1]({ bpm: 90, offset: 0 });
    answers[0]({ bpm: 60, offset: 0 });
    await Promise.all([first, second]);
    expect(player.state.name).toBe('second.mp3');
    expect(player.state.tempo.bpm).toBe(90);
    expect(audio.src).toContain('second.mp3');
  });
  test('a replaced file is released from memory', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { audio, player } = setup();
    await player.load(new File(['x'], 'one.mp3'));
    const old = audio.src;
    await player.load(new File(['y'], 'two.mp3'));
    expect(revoke).toHaveBeenCalledWith(old);
    expect(player.state.name).toBe('two.mp3');
  });
});

describe('reading a song from the web', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  test('a site that refuses is blocked', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    expect(await analyseAudio('https://a.com/a.mp3', new AbortController().signal)).toBe('blocked');
  });
  test('an endless stream is given up after 50 MB', async () => {
    let sent = 0, cancelled = false;
    vi.stubGlobal('fetch', async () => new Response(new ReadableStream({
      pull(c) { sent += 1 << 20; c.enqueue(new Uint8Array(1 << 20)); },
      cancel() { cancelled = true; },
    })));
    expect(await analyseAudio('https://a.com/live', new AbortController().signal)).toBe('blocked');
    expect(cancelled).toBe(true);
    expect(sent).toBeLessThan(54 * (1 << 20));
  });
  test('a site that stalls is given up after 15 s', async () => {
    vi.stubGlobal('fetch', (_: string, o: RequestInit) => new Promise((_ok, no) => o.signal!.addEventListener('abort', () => no(o.signal!.reason))));
    const result = analyseAudio('https://a.com/slow', new AbortController().signal);
    await vi.advanceTimersByTimeAsync(15_100);
    expect(await result).toBe('blocked');
  });
});
