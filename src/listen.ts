/** Listens to the sound of another browser tab, to find its beat. Nothing is recorded or sent anywhere. */
import type { Heard } from './ear';
import type { Live } from './player';

/** enough for the beat finder, in samples a second */
const RATE = 22_050;

/** Gives the sound of a track in pieces, each with the moment it is heard. Only Chrome and its relatives have it. */
type Piece = { timestamp: number; sampleRate: number; numberOfFrames: number; numberOfChannels: number; copyTo(to: Float32Array, o: { planeIndex: number; format: string }): void; close(): void };
type Processor = new (o: { track: MediaStreamTrack; maxBufferSize?: number }) => { readable: ReadableStream<Piece> };
const processor = () => (window as { MediaStreamTrackProcessor?: Processor }).MediaStreamTrackProcessor;

/** Sharing a tab with its sound works in Chrome, Edge and their relatives on computers. */
export const canListen = () => !!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices
  && 'suppressLocalAudioPlayback' in navigator.mediaDevices.getSupportedConstraints() && !!processor() && !/Android/i.test(navigator.userAgent);

export type Refusal = 'cancelled' | 'no-sound' | 'failed';

/** Asks which tab to listen to. Call it during a click. */
export async function listenToTab(name: string, onHeard: (h: Heard) => void, onEnd: () => void): Promise<Live | Refusal> {
  let stream: MediaStream;
  try {
    const asked: Record<string, unknown> = {
      // Browsers insist on a picture; it is not used. Asking for few frames of it slows this page down as well, in Edge.
      video: { displaySurface: 'browser' },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
      selfBrowserSurface: 'exclude', systemAudio: 'include', surfaceSwitching: 'include',
    };
    const Controller = (window as { CaptureController?: new () => { setFocusBehavior(b: string): void } }).CaptureController;
    if (Controller) {
      const controller = new Controller();
      controller.setFocusBehavior('no-focus-change');                     // stay here, with the scene
      asked.controller = controller;
    }
    stream = await navigator.mediaDevices.getDisplayMedia(asked);
  } catch (e) {
    return (e as DOMException).name === 'NotAllowedError' ? 'cancelled' : 'failed';
  }

  let over = false, worker: Worker | null = null;
  const stop = () => {
    if (over) return;
    over = true;
    stream.getTracks().forEach((t) => t.stop());
    worker?.terminate();
  };
  const sound = stream.getAudioTracks()[0];
  if (!sound) {
    stop();
    return 'no-sound';
  }
  try {
    const ear = (worker = new Worker(new URL('./beat.worker.ts', import.meta.url), { type: 'module' }));
    ear.onmessage = ({ data }: MessageEvent<Heard>) => { if (!over) onHeard(data); };
    for (const track of stream.getTracks()) track.addEventListener('ended', () => { if (!over) { stop(); onEnd(); } });
    if (stream.getTracks().some((t) => t.readyState === 'ended')) throw new Error('sharing already ended');

    // Shared sound arrives here about a tenth of a second late, but its time stamps say when it is heard.
    const pieces = new (processor()!)({ track: sound, maxBufferSize: 200 }).readable.getReader();
    let begin: number | null = null, rate = 0, sent = 0;
    const send = (piece: Float32Array<ArrayBuffer>) => {
      sent += piece.length;
      ear.postMessage(piece, [piece.buffer]);
    };
    /** Gaps in the sound still count as time. */
    const fill = (until: number) => {
      const gap = Math.round((until - begin!) * rate) - sent;
      if (gap > rate * 0.02) send(new Float32Array(Math.min(gap, rate * 15)));
      if (gap > rate * 15) sent = Math.round((until - begin!) * rate);
    };
    const quiet = setInterval(() => {
      if (over) clearInterval(quiet);
      else if (begin !== null) fill(performance.now() / 1000 - 1);       // a tab that is paused may send nothing at all
    }, 1000);
    void (async () => {
      for (;;) {
        const { value, done } = await pieces.read();
        if (done || over) {
          value?.close();
          return;
        }
        const at = value.timestamp / 1e6, every = Math.max(1, Math.round(value.sampleRate / RATE));
        const piece = new Float32Array(Math.floor(value.numberOfFrames / every)), channel = new Float32Array(value.numberOfFrames);
        for (let c = 0; c < value.numberOfChannels; c++) {
          value.copyTo(channel, { planeIndex: c, format: 'f32-planar' });
          for (let i = 0; i < piece.length * every; i++) piece[Math.floor(i / every)] += channel[i] / every / value.numberOfChannels;
        }
        if (begin === null) {
          begin = at;
          rate = value.sampleRate / every;
          ear.postMessage({ listen: true, rate });
        }
        value.close();
        fill(at);
        send(piece);
      }
    })().catch((e) => { if (!over) { console.info('The sound of the tab stopped:', e); stop(); onEnd(); } });
    return {
      name, stop,
      time: () => (begin === null ? 0 : performance.now() / 1000 - begin),
      follow: (tapped) => ear.postMessage({ tapped }),
    };
  } catch (e) {
    console.info('Could not listen to the tab:', e);
    stop();
    return 'failed';
  }
}
