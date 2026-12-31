/** Writes an MP4 file with one H.264 track from encoded pictures. The index comes first, so it plays while it loads. */
export interface Picture { data: Uint8Array; key: boolean }
export interface Movie { width: number; height: number; fps: number; avcC: Uint8Array; pictures: Picture[] }

type Piece = Uint8Array | string | number[];
const u16 = (...all: number[]) => all.flatMap((n) => [(n >>> 8) & 255, n & 255]);
const u32 = (...all: number[]) => all.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
function join(...pieces: Piece[]): Uint8Array {
  const all = pieces.map((p) => (typeof p === 'string' ? new TextEncoder().encode(p) : p)), out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}
const box = (name: string, ...pieces: Piece[]) => { const inside = join(...pieces); return join(u32(inside.length + 8), name, inside); };
const zeros = (n: number): number[] => new Array(n).fill(0);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

export function mp4({ width, height, fps, avcC, pictures }: Movie): Uint8Array {
  const SCALE = fps * 512, length = pictures.length * 512, keys = pictures.flatMap((p, i) => (p.key ? [i + 1] : []));
  const start = box('ftyp', 'isom', u32(512), 'isomiso2avc1mp41');
  const index = (offset: number) => box('moov',
    box('mvhd', u32(0, 0, 0, SCALE, length, 0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2)),
    box('trak',
      box('tkhd', u32(3, 0, 0, 1, 0, length), zeros(16), MATRIX, u32(width * 65536, height * 65536)),
      box('mdia',
        box('mdhd', u32(0, 0, 0, SCALE, length), u16(0x55c4, 0)),
        box('hdlr', u32(0, 0), 'vide', zeros(12), 'Video\0'),
        box('minf',
          box('vmhd', u32(1), zeros(8)),
          box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl',
            box('stsd', u32(0, 1), box('avc1', zeros(6), u16(1), zeros(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zeros(32), u16(24, 0xffff),
              box('avcC', avcC), box('colr', 'nclx', u16(1, 1, 1), [0]))),
            box('stts', u32(0, 1, pictures.length, 512)),
            box('stss', u32(0, keys.length, ...keys)),
            box('stsc', u32(0, 1, 1, pictures.length, 1)),
            box('stsz', u32(0, 0, pictures.length, ...pictures.map((p) => p.data.length))),
            box('stco', u32(0, 1, offset)))))));
  const head = start.length + index(0).length + 8;
  return join(start, index(head), box('mdat', ...pictures.map((p) => p.data)));
}
