/** Test sounds with a known answer. */
export function clicks(o: { bpm: number; offset: number; seconds: number; rate: number }): Float32Array {
  const out = new Float32Array(Math.floor(o.seconds * o.rate));
  for (let t = o.offset; t < o.seconds; t += 60 / o.bpm) {
    const start = Math.round(t * o.rate);
    for (let i = 0; i < o.rate * 0.05 && start + i < out.length; i++) {
      out[start + i] = 0.8 * Math.sin((2 * Math.PI * 180 * i) / o.rate) * Math.exp(-i / (o.rate * 0.012));
    }
  }
  return out;
}

/** The same noise every time, without a cycle a beat finder could pick up (mulberry32). */
export function noise(length: number, level = 0.3): Float32Array {
  let s = 12345;
  return Float32Array.from({ length }, () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1) * level;
  });
}
