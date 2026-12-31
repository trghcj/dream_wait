/** Shared shader code. Colors in the backdrop shaders are written as they appear on screen (sRGB). */
export const NOISE = /* glsl */ `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec2 e = vec2(0, 1);
  return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y),
             mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z);
}
/** bends bright values gently toward white, so the moon never overflows */
vec3 finish(vec3 c, float bright) {
  c = max(c, 0.) * (.94 + .07 * bright) + vec3(.004, .010, .026) * bright;
  c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c));
  return mix(c, c * c * (3. - 2. * c), .25);
}
float fbm(vec2 p, int n) {
  float a = .5, s = 0.;
  for (int i = 0; i < n; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; }
  return s;
}
`;

/** The colors of the midnight garden: the painted picture and the beach both pass through here, so they always match. */
export const DREAM = /* glsl */ `
/** plum shadows, lavender in the middle, and blush where the moon falls */
vec3 dream(vec3 c) {
  float l = dot(c, vec3(.30, .50, .20));
  vec3 soft = mix(vec3(.030, .040, .140), vec3(.270, .290, .660), smoothstep(0., .34, l));
  soft = mix(soft, vec3(.900, .660, .860), smoothstep(.27, .64, l));
  soft = mix(soft, vec3(1., .950, .970), smoothstep(.62, .98, l));
  return mix(c, soft, .34 * smoothstep(.16, -.04, c.r - c.b));        // lamps and other warm lights keep their color
}
/** rose light low in the sky, strongest under the moon */
vec3 blush(float az, float el) {
  return (vec3(.200, .070, .140) * exp(-el / .070) + vec3(.080, .025, .100) * exp(-el / .24)) * (.62 + .38 * smoothstep(-.7, .5, az));
}
`;

/** Where a direction lies in the painted panorama: 160 degrees wide, 60 high, finer near the horizon. */
export const PANORAMA = /* glsl */ `
const float WIDE = 2.7925, HIGH = 1.0472, MOON_AZ = .405, MOON_EL = .200, MOON_R = .060;
vec2 panorama(float az, float el, float squeeze) {
  return vec2(az * squeeze / WIDE + .5, sqrt(clamp(el, 0., HIGH) / HIGH));
}
// The picture's alpha says how far the land is, .5 near to .9 far, and 1 where the sky is free.
const float NEAR = 200., FAR = 2300.;
float landAlpha(float metres) { return .5 + .4 * floor(32. * clamp((metres - NEAR) / (FAR - NEAR), 0., 1.) + .5) / 32.; }
float metresOf(float alpha) { return NEAR + (FAR - NEAR) * clamp((alpha - .5) / .4, 0., 1.); }
`;
