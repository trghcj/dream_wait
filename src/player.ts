/** Plays a song and says where in the loop the scene should be. */
import { chase, positionAt, realign } from './clock';
import type { Heard } from './ear';
import { beatsApart, TapTempo, type Tempo } from './tempo';

export type TempoState = 'none' | 'finding' | 'found' | 'blocked' | 'unclear' | 'tapped' | 'live' | 'silent';
export type Analyse = (source: string | File, signal: AbortSignal) => Promise<Tempo | null | 'blocked'>;

/** Sound that plays elsewhere and is only listened to. */
export interface Live {
  name: string;
  /** seconds since listening began, as heard */
  time(): number;
  /** taps say which beat to follow */
  follow(tapped: Tempo): void;
  stop(): void;
}

export interface PlayerState {
  name: string | null;
  /** the song is playing */
  playing: boolean;
  /** the silent loop is running; only matters while no song has started */
  moving: boolean;
  /** following the sound of another tab */
  live: boolean;
  loadError: boolean;
  tempo: Tempo;
  tempoState: TempoState;
  start: number;
  volume: number;
  duration: number;
}

const near = (a: Tempo, b: Tempo) => Math.abs(a.bpm / b.bpm - 1) < 0.09;
const SILENT: Tempo = { bpm: 66, offset: 0 };
/** longest gap between two reports of the audio clock that is filled in, in seconds */
const FILL = 0.25;

export class Player {
  readonly state: PlayerState;
  onChange: () => void = () => {};

  private readonly taps = new TapTempo();
  private pending: AbortController | null = null;
  private objectUrl: string | null = null;
  private started = false;                 // this song has been played at least once
  private shown: number;                   // last position handed out
  private added = 0;                       // keeps the position continuous when the clock changes
  private moved = true;                    // the clock changed since the last position
  private silentSince: number | null = null;
  private report = { time: -1, at: 0 };     // last report of the audio clock, and when it came
  private lastTime = 0;
  private live: Live | null = null;
  private found: Tempo | null = null;      // what the sound itself said
  private lastNow: number | null = null;   // when the last position was handed out, while listening

  constructor(private readonly audio: HTMLAudioElement, private readonly analyse: Analyse, options: { moving?: boolean; beat?: number } = {}) {
    this.shown = options.beat ?? 0;
    this.state = { name: null, playing: false, moving: options.moving ?? true, live: false, loadError: false, tempo: SILENT, tempoState: 'none', start: 0, volume: 0.8, duration: NaN };
    audio.volume = this.state.volume;
    audio.addEventListener('play', () => { this.started = this.moved = true; this.set({ playing: true }); });
    audio.addEventListener('pause', () => { if (!this.live) this.set({ playing: false }); });
    audio.addEventListener('ended', () => { this.seek(this.state.start); void this.play(); });
    audio.addEventListener('loadedmetadata', () => {
      this.set({ duration: audio.duration });
      this.setStart(this.state.start);
    });
    audio.addEventListener('error', () => {
      if (this.state.name === null || this.live) return;
      this.pending?.abort();
      this.pending = null;
      this.leaveSong();
      this.set({ name: null, playing: false, moving: true, loadError: true, tempo: SILENT, tempoState: 'none' });
    });
  }

  async load(source: { url: string; name: string } | File): Promise<void> {
    this.stopListening();
    this.pending?.abort();
    const job = (this.pending = new AbortController());
    this.audio.pause();
    this.leaveSong();
    this.taps.clear();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = source instanceof File ? URL.createObjectURL(source) : null;
    this.audio.src = source instanceof File ? this.objectUrl! : source.url;
    this.set({ name: source.name, playing: false, loadError: false, tempo: SILENT, tempoState: 'finding', duration: NaN });
    this.audio.load();

    const found = await this.analyse(source instanceof File ? source : source.url, job.signal).catch(() => null);
    if (this.pending !== job || this.state.tempoState !== 'finding') return;
    this.moved = true;
    if (found === 'blocked') this.set({ tempoState: 'blocked' });
    else if (found === null) this.set({ tempoState: 'unclear' });
    else {
      this.found = found;
      this.set({ tempo: found, tempoState: 'found' });
    }
  }

  /** Follows sound that plays elsewhere, in place of a song. */
  listen(live: Live): void {
    this.stopListening();
    this.pending?.abort();
    this.pending = null;
    this.live = live;
    this.lastNow = null;
    this.audio.pause();
    this.leaveSong();
    this.taps.clear();
    this.set({ name: live.name, live: true, playing: true, loadError: false, tempo: SILENT, tempoState: 'finding' });
  }

  heard(what: Heard): void {
    if (!this.live) return;
    if (this.state.tempoState === 'tapped' && what !== 'silent') {
      // the sound keeps the tapped beat in place; anything else is a look from before the taps
      if (typeof what !== 'string' && near(what, this.state.tempo) && Math.abs(beatsApart(what, this.state.tempo)) < 0.3) this.set({ tempo: what });
    } else if (typeof what === 'string') this.set({ tempoState: what });
    else this.set({ tempo: what, tempoState: 'live' });
  }

  stopListening(): void {
    if (!this.live) return;
    this.live.stop();
    this.live = null;
    this.leaveSong();
    this.set({ name: null, live: false, playing: false, moving: true, tempo: SILENT, tempoState: 'none' });
  }

  /** Plays or pauses the song; without a song, the silent loop. */
  async toggle(): Promise<void> {
    if (this.state.name === null) {
      this.moved = true;
      this.set({ moving: !this.state.moving });
    } else if (this.live) this.set({ playing: !this.state.playing });
    else if (this.state.playing) this.audio.pause();
    else await this.play();
  }

  setStart(seconds: number): void {
    const { duration } = this.state;
    const start = Math.max(0, Number.isFinite(duration) ? Math.min(seconds, duration - 1) : seconds);
    this.set({ start });
    if (this.state.name !== null && !this.live) this.seek(start);
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.min(1, Math.max(0, volume));
    this.set({ volume: this.audio.volume });
  }

  tap(): void {
    if (this.state.name === null) return;
    const taps = this.taps.tap(this.live ? this.live.time() : this.audio.currentTime);
    if (!taps) return;
    this.live?.follow(taps);
    // the sound gives a more exact speed than taps can
    const tempo = this.found && near(taps, this.found) ? { bpm: this.found.bpm, offset: taps.offset } : taps;
    this.moved = true;
    this.set({ tempo, tempoState: 'tapped' });
  }

  /** Beats since the scene began. `now` is any steady clock in seconds. */
  position(now: number): number {
    if (this.live) return this.livePosition(this.live, now);
    const song = this.started && this.state.name !== null;
    if (!song && !this.state.moving) return this.shown;
    if (song) {
      const raw = positionAt(this.songTime(now), this.state.tempo);
      if (this.moved) this.added = realign(this.shown, raw);
      this.shown = raw + this.added;
    } else {
      if (this.moved || this.silentSince === null) {
        this.silentSince = now;
        this.added = this.shown;
      }
      this.shown = positionAt(now - this.silentSince, SILENT) + this.added;
    }
    this.moved = false;
    return this.shown;
  }

  private livePosition(live: Live, now: number): number {
    const passed = this.lastNow === null ? 0 : now - this.lastNow, { tempo, tempoState, playing } = this.state;
    this.lastNow = now;
    if (!playing) return this.shown;
    const beats = (Math.min(FILL, Math.max(0, passed)) * tempo.bpm) / 60;
    const known = tempoState === 'live' || tempoState === 'tapped';
    this.shown = known ? chase(this.shown, positionAt(live.time(), tempo), beats) : this.shown + beats;
    return this.shown;
  }

  /** The audio clock moves in small steps; this fills in between them. */
  private songTime(now: number): number {
    const time = this.audio.currentTime;
    if (time !== this.report.time) this.report = { time, at: now };
    const smooth = time + (this.state.playing ? Math.min(FILL, now - this.report.at) : 0);
    const back = this.lastTime - smooth;
    if (!(back > 0 && back <= FILL)) this.lastTime = smooth;
    return this.lastTime;
  }

  private seek(seconds: number): void {
    this.audio.currentTime = seconds;
    this.lastTime = seconds;
    this.moved = true;
  }

  private async play(): Promise<void> {
    try {
      await this.audio.play();
    } catch {
      this.set({ playing: !this.audio.paused });      // refused, or replaced by another song meanwhile
    }
  }

  private leaveSong(): void {
    this.started = false;
    this.moved = true;
    this.found = null;
  }

  private set(change: Partial<PlayerState>): void {
    Object.assign(this.state, change);
    this.onChange();
  }
}

const MAX_BYTES = 50 * (1 << 20), MAX_WAIT = 15_000, RATE = 22_050;

/** Downloads a song a second time to look at its samples. Most sites do not allow that; the song still plays then. */
async function download(url: string, signal: AbortSignal): Promise<ArrayBuffer | 'blocked'> {
  const stop = new AbortController(), quit = () => stop.abort(new Error('stopped'));
  const timer = setTimeout(quit, MAX_WAIT);
  signal.addEventListener('abort', quit);
  try {
    const answer = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!answer.ok || !answer.body) return 'blocked';
    const reader = answer.body.getReader(), chunks: Uint8Array<ArrayBuffer>[] = [];
    for (let size = 0; ;) {
      const { done, value } = await reader.read();
      if (done) return await new Blob(chunks).arrayBuffer();
      chunks.push(value);
      size += value.length;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return 'blocked';
      }
    }
  } catch {
    return 'blocked';
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', quit);
  }
}

export async function analyseAudio(source: string | File, signal: AbortSignal): Promise<Tempo | null | 'blocked'> {
  if (source instanceof File && source.size > MAX_BYTES) return null;
  const bytes = source instanceof File ? await source.arrayBuffer() : await download(source, signal);
  if (bytes === 'blocked') return 'blocked';
  if (signal.aborted) return null;
  const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
  const mono = new Float32Array(Math.min(sound.length, RATE * 90));
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const channel = sound.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / sound.numberOfChannels;
  }
  const worker = new Worker(new URL('./beat.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Tempo | null>((done, fail) => {
      worker.onmessage = ({ data }: MessageEvent<Tempo | null>) => done(data);
      worker.onerror = fail;
      signal.addEventListener('abort', () => done(null));
      worker.postMessage({ song: mono, rate: sound.sampleRate }, [mono.buffer]);
    });
  } finally {
    worker.terminate();
  }
}
