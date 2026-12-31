/** Runs the beat finder beside the page: a look takes long enough to make the scene stutter. */
import { Ear } from './ear';
import { detectTempo, type Tempo } from './tempo';

/** `song` asks once about a whole song; `listen` starts following live sound, which then arrives in pieces;
 * `tapped` says which beat to follow in it. */
export type Ask = { song: Float32Array; rate: number } | { listen: true; rate: number } | { tapped: Tempo } | Float32Array;

let ear: Ear | null = null;
self.onmessage = ({ data }: MessageEvent<Ask>) => {
  if (data instanceof Float32Array) {
    const heard = ear?.hear(data);
    if (heard) self.postMessage(heard);
  } else if ('song' in data) self.postMessage(detectTempo(data.song, data.rate));
  else if ('tapped' in data) ear?.follow(data.tapped);
  else ear = new Ear(data.rate);
};
