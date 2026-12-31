/** Draws the loop picture by picture and encodes it, for public/dreams-wait.mp4. Run with `npm run video`. */
import { cameraOf, createScene } from '../src/scene';
import { WEAPONS } from '../src/scene/weapons';
import { frameAt, LOOP_BEATS } from '../src/timeline';
import { mp4, type Picture } from './mp4';

const WIDTH = 1920, HEIGHT = 1080, FPS = 30, SECONDS = (LOOP_BEATS * 60) / 66, COUNT = Math.round(SECONDS * FPS);

/** the same quality in every picture, 0 best to 51 worst: a fixed bitrate would starve the swarm of butterflies */
const QUANTIZER = 33;

/** `title` is a see-through picture of the heading. Returns the file as base64. */
async function record(weapon: string, title: string): Promise<string> {
  const canvas = document.createElement('canvas'), flat = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }), pen = flat.getContext('2d', { alpha: false })!;
  const scene = await createScene(canvas, 'high', Math.max(0, WEAPONS.findIndex((w) => w.id === weapon)));
  scene.resize(WIDTH, HEIGHT);                  // the page has two dots to a pixel, so this draws 3840 x 2160
  pen.imageSmoothingQuality = 'high';
  const heading = Object.assign(new Image(), { src: title });
  await heading.decode();
  const pictures: Picture[] = [];
  let avcC: Uint8Array | null = null, trouble: unknown = null;
  const encoder = new VideoEncoder({
    output(chunk, about) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      pictures.push({ data, key: chunk.type === 'key' });
      const d = about?.decoderConfig?.description;
      if (d) avcC ??= new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer : d as ArrayBuffer).slice();
    },
    error(e) { trouble = e; },
  });
  encoder.configure({ codec: 'avc1.640033', width: WIDTH, height: HEIGHT, bitrateMode: 'quantizer', framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } });
  for (let i = 0; i < COUNT && !trouble; i++) {
    const beat = (i / COUNT) * LOOP_BEATS, f = frameAt(beat);
    scene.draw(f, (beat / LOOP_BEATS) * Math.PI * 2, i / FPS, undefined, cameraOf(f));
    pen.drawImage(canvas, 0, 0, WIDTH, HEIGHT);
    pen.drawImage(heading, 0, 0, WIDTH, HEIGHT);
    const frame = new VideoFrame(flat, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0, avc: { quantizer: QUANTIZER } });
    frame.close();
    while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
  }
  await encoder.flush();
  if (trouble || !avcC || pictures.length !== COUNT) throw new Error(`Encoding failed: ${trouble ?? `${pictures.length} of ${COUNT} pictures`}`);
  const file = new Blob([mp4({ width: WIDTH, height: HEIGHT, fps: FPS, avcC, pictures }) as BlobPart]);
  return new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(',')[1]); r.readAsDataURL(file); });
}
Object.assign(window, { record });
