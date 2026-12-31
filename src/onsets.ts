/** How strongly new sounds begin, many times a second: drums and notes stand out here even under loud pads. */
const SIZE = 1024, HALF = SIZE / 2, BANDS = 24, LOW = 40, HIGH = 9000;

const hann = Float32Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
const cos = Float32Array.from({ length: HALF }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const sin = Float32Array.from({ length: HALF }, (_, i) => -Math.sin((2 * Math.PI * i) / SIZE));
const swap = Uint16Array.from({ length: SIZE }, (_, i) => {
  let r = 0;
  for (let b = 1; b < SIZE; b <<= 1) r = (r << 1) | (i & b ? 1 : 0);
  return r;
});

/** Fourier transform in place, for SIZE values. */
function transform(re: Float32Array, im: Float32Array): void {
  for (let i = 0; i < SIZE; i++) {
    const j = swap[i];
    if (j > i) {
      const x = re[i], y = im[i];
      re[i] = re[j]; im[i] = im[j];
      re[j] = x; im[j] = y;
    }
  }
  for (let n = 2; n <= SIZE; n <<= 1) {
    const half = n >> 1, step = SIZE / n;
    for (let i = 0; i < SIZE; i += n) {
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half, c = cos[k * step], s = sin[k * step];
        const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y;
        re[a] += x; im[a] += y;
      }
    }
  }
}

/** One value for each `hop` samples, around zero. All zeros when there is no sound. */
export function onsets(samples: Float32Array, rate: number, hop: number): Float32Array {
  const n = Math.floor(samples.length / hop), out = new Float32Array(n), power = new Float32Array(n * BANDS);
  const edge = Array.from({ length: BANDS + 1 }, (_, b) => Math.round((LOW * (HIGH / LOW) ** (b / BANDS) * SIZE) / rate));
  for (let b = 1; b <= BANDS; b++) edge[b] = Math.max(edge[b], edge[b - 1] + 1);
  const re = new Float32Array(SIZE), im = new Float32Array(SIZE), mean = new Float64Array(BANDS);
  const padded = new Float32Array(n * hop + hop + SIZE);         // so that no frame reaches outside
  padded.set(samples.subarray(0, n * hop), HALF);
  // two frames share one transform: one in the real part, one in the imaginary part
  for (let f = 0; f < n; f += 2) {
    for (let i = 0; i < SIZE; i++) {
      const at = f * hop + i;
      re[i] = padded[at] * hann[i];
      im[i] = padded[at + hop] * hann[i];
    }
    transform(re, im);
    for (let b = 0; b < BANDS; b++) {
      let one = 0, two = 0;
      for (let k = edge[b]; k < edge[b + 1] && k < HALF; k++) {
        const r = re[k], i = im[k], r2 = re[SIZE - k], i2 = im[SIZE - k];
        one += (r + r2) * (r + r2) + (i - i2) * (i - i2);
        two += (i + i2) * (i + i2) + (r2 - r) * (r2 - r);
      }
      power[f * BANDS + b] = one;
      mean[b] += one / n;
      if (f + 1 < n) { power[(f + 1) * BANDS + b] = two; mean[b] += two / n; }
    }
  }
  const all = mean.reduce((a, b) => a + b, 0) / BANDS;
  if (all <= 0) return out;
  for (let b = 0; b < BANDS; b++) {
    const scale = 10 / (mean[b] + 1e-4 * all);             // each band counts alike, unless it is all but empty
    for (let f = 0; f < n; f++) power[f * BANDS + b] = Math.log1p(power[f * BANDS + b] * scale);
  }
  for (let f = 2; f < n; f++) {
    for (let b = 0; b < BANDS; b++) out[f] += Math.max(0, power[f * BANDS + b] - power[(f - 2) * BANDS + b]);
  }
  // against the second around it, so loud and quiet passages count alike
  const reach = Math.round(rate / hop / 2), sums = new Float64Array(n + 1);
  for (let f = 0; f < n; f++) sums[f + 1] = sums[f] + out[f];
  return out.map((v, f) => {
    const a = Math.max(0, f - reach), z = Math.min(n, f + reach + 1);
    return v - (sums[z] - sums[a]) / (z - a);
  });
}
