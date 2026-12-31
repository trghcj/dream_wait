/** Paints public/panorama.webp: the night sky, clouds, mountains, the far city and trees. Run with `npm run paint`. */
import * as THREE from 'three';
import { NOISE, PANORAMA } from '../src/scene/glsl';

const FULL = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`;

const PAINT = /* glsl */ `
varying vec2 vUv; uniform vec2 uPixel;
${NOISE}${PANORAMA}
const vec3 SUN = vec3(.58, .42, -.70);

// peaks: angle (rad), distance, height, radius
const float CITY = .47;                                            // the direction of the city
const int PEAKS = 17;
vec4 peak(int i) {
  if (i == 0) return vec4(-.115, 1300., 330., 430.);                // the great horn, left of the pistol
  if (i == 1) return vec4(-.030, 1500., 225., 470.);
  if (i == 2) return vec4(-.235, 1080., 190., 300.);
  if (i == 3) return vec4(-.390, 1250., 345., 440.);
  if (i == 4) return vec4(-.560, 1120., 250., 420.);
  if (i == 5) return vec4(.075, 1750., 215., 400.);
  if (i == 6) return vec4(.165, 1900., 120., 300.);
  if (i == 7) return vec4(-.170, 640., 40., 230.);
  if (i == 8) return vec4(-.340, 600., 58., 260.);
  if (i == 9) return vec4(-.520, 620., 66., 300.);
  if (i == 10) return vec4(-.800, 1200., 300., 520.);
  if (i == 11) return vec4(-1.05, 1150., 240., 520.);
  if (i == 12) return vec4(-1.32, 1150., 260., 560.);
  if (i == 13) return vec4(-.880, 640., 60., 380.);
  if (i == 14) return vec4(1.02, 1700., 260., 560.);                 // the headland beyond the city
  if (i == 15) return vec4(1.28, 1450., 300., 560.);
  return vec4(.86, 1900., 110., 330.);
}
float ridged(vec2 p, int n) {
  float a = .5, s = 0., w = 1.;
  for (int i = 0; i < n; i++) {
    float r = 1. - abs(2. * noise(p) - 1.); r *= r * w; w = clamp(r * 1.6, 0., 1.);
    s += a * r; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5;
  }
  return s;
}
float ground(vec2 p, int n) {
  float h = 0.;
  vec2 warp = (vec2(noise(p * .006), noise(p * .006 + 40.)) - .5) * 90.;
  for (int i = 0; i < PEAKS; i++) {
    vec4 k = peak(i);
    float d = length(p + warp - k.y * vec2(sin(k.x), -cos(k.x))) / k.w;
    if (d < 1.) h = max(h, k.z * pow(1. - d, 1.42) * 1.12) + .12 * min(h, k.z * (1. - d)) * (1. - d);
  }
  float r = ridged(p * .0052, n), gully = ridged(p * .0150 + warp * .02 + 9., n - 1);
  return h * (.50 + .74 * r + .26 * gully) - 3.;
}

/** treetops: height of the crowns in x, a number for each tree in y */
vec2 crowns(vec2 p, float size) {
  vec2 g = p / size, c = floor(g), best = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = c + vec2(x, y); float r = hash(id + 5.);
    vec2 d = g - id - .5 - .7 * (vec2(r, hash(id + 71.)) - .5);
    float h = (.6 + .4 * r) * sqrt(max(0., 1. - dot(d, d) / (.42 + .3 * r)));
    if (h > best.x) best = vec2(h, r);
  }
  return best;
}

/** a small far galaxy, tilted, with two arms */
vec3 galaxy(vec2 p, vec2 at, float size, float turn, float flat_, vec3 hue) {
  p = (p - at) / size; p = vec2(cos(turn) * p.x + sin(turn) * p.y, (cos(turn) * p.y - sin(turn) * p.x) / flat_);
  float r = length(p), arm = .5 + .5 * cos(2. * atan(p.y, p.x) - 5.5 * log(r + .06));
  return hue * exp(-r * 2.6) * (.35 + .9 * arm * smoothstep(.05, .35, r)) + vec3(1., .88, .82) * .9 * exp(-r * r * 38.);
}
vec3 sky(float az, float el) {
  float town = exp(-pow((az - CITY) / .55, 2.));
  vec3 c = mix(vec3(.300, .200, .440), vec3(.120, .085, .310), smoothstep(0., .16, el));
  c = mix(c, vec3(.040, .036, .160), smoothstep(.12, .48, el));
  c = mix(c, vec3(.018, .020, .090), smoothstep(.45, 1., el));
  c += vec3(.36, .15, .24) * exp(-el / .055) * (.35 + .65 * town) + vec3(.16, .06, .17) * exp(-el / .16) * (.4 + .6 * town);
  // a river of stars that arches over the mountains, with rose and blue clouds of gas in it
  vec2 p = vec2(az + .02, el), mid = vec2(0., -.62); float r = length(p - mid), along = atan(p.x - mid.x, p.y - mid.y);
  float across = r - .955 - .02 * sin(along * 9.), band = exp(-pow(across / .085, 2.)) * smoothstep(.02, .20, el);
  vec2 q = vec2(along * 11., across * 17.);
  q += (vec2(fbm(q + 5., 4), fbm(q + 31., 4)) - .45) * 1.3;
  float dust = fbm(q, 6), dark = smoothstep(.46, .70, fbm(q * vec2(.9, 1.9) + 60., 5)) * exp(-pow((across + .008) / .045, 2.));
  vec3 gas = mix(vec3(.22, .13, .44), vec3(.62, .24, .48), smoothstep(.40, .66, fbm(q * .55 + 12., 4)));
  gas = mix(gas, vec3(.16, .36, .66), smoothstep(.48, .68, fbm(q * .6 + 90., 4)));
  c += band * (gas * smoothstep(.30, .74, dust) * 1.05 + vec3(.10, .09, .19)) * (1. - .80 * dark);
  c += vec3(.95, .90, 1.) * band * step(.9925, hash(floor(vec2(az * 1500., el * 1500.)))) * .30 * (1. - dark);
  vec2 v = vec2(az, el);
  c += galaxy(v, vec2(.165, .315), .030, .5, .42, vec3(.50, .40, .95)) + galaxy(v, vec2(-.60, .30), .018, -.7, .35, vec3(.80, .45, .75)) * .8 + galaxy(v, vec2(.62, .34), .020, 1.1, .55, vec3(.40, .60, 1.)) * .8;
  return c;
}

/** far ranges, paler the farther: height of the ridge of layer k */
float ridgeline(float az, float k) {
  float x = az * (5.5 + 2.2 * k) + 17.3 * k, h = 0., a = .55;
  for (int i = 0; i < 6; i++) { float n = 1. - abs(2. * noise(vec2(x, 3. + k)) - 1.); h += a * n; x = x * 2.07 + 5.1; a *= .47; }
  return (.150 - .034 * k) * (h - .28) * (.80 + .35 * sin(az * 2.6 + 2.1 * k)) + .012;
}

/** windows of a building; p in floors and columns */
vec3 windows(vec2 p, float id, float dim) {
  vec2 cell = floor(p), in_ = fract(p);
  float lit = step(.44 + .24 * hash(vec2(id, 5.)), hash(cell + vec2(id * 7., 3.))) , pane = smoothstep(.12, .24, in_.x) * smoothstep(.94, .80, in_.x) * smoothstep(.14, .30, in_.y) * smoothstep(.92, .76, in_.y);
  float tone = hash(vec2(id + cell.y * .37, 9.));
  vec3 lamp = tone < .62 ? vec3(1., .74, .42) : tone < .84 ? vec3(1., .58, .74) : vec3(.62, .84, 1.);
  return lamp * lit * pane * (.45 + .55 * hash(cell + 17.)) * dim;
}
/** the skyline on the other side of the bay: color, and in w whether there is a building */
vec4 city(float az, float el) {
  vec4 c = vec4(0.);
  for (int l = 0; l < 3; l++) {                                      // the crowd of ordinary houses, in three rows
    float n = float(l), wide = .0120 - .0022 * n, x = (az + n * .0047) / wide, id = floor(x), r = hash(vec2(id, 11. + n)), q = hash(vec2(id, 47. + n));
    float spread = exp(-pow((az - CITY + .02) / (.18 + .05 * n), 2.));
    float tall = (.0045 + .040 * spread * (.22 + .78 * r * r) * (1. - .20 * n)) * step(abs(az - CITY), .36 + .16 * q), at = fract(x) - .5;
    float half_ = .33 + .16 * q, top = tall + (q > .6 ? -abs(at) * .010 : q > .35 ? at * .008 : 0.);     // gables, slanted and flat roofs
    if (r > .80) half_ *= mix(1., .55, step(tall * .72, el));
    if (el < top && abs(at) < half_) c = vec4(mix(vec3(.065, .055, .150), vec3(.150, .115, .240), .35 * n + .4 * fract(x)) + windows(vec2(fract(x) * 5., el / .00165), id + 131. * n, 1. - .16 * n), 1.);
  }
  // towers with a shape of their own: place, height, half width, kind
  for (int i = 0; i < 11; i++) {
    vec4 b = i == 0 ? vec4(.300, .046, .0075, 1.) : i == 1 ? vec4(.332, .071, .0062, 2.) : i == 2 ? vec4(.366, .058, .0085, 3.) : i == 3 ? vec4(.398, .094, .0080, 0.) : i == 4 ? vec4(.430, .066, .0095, 4.)
      : i == 5 ? vec4(.462, .083, .0070, 5.) : i == 6 ? vec4(.494, .110, .0085, 2.) : i == 7 ? vec4(.528, .062, .0100, 3.) : i == 8 ? vec4(.560, .077, .0065, 1.) : i == 9 ? vec4(.592, .050, .0090, 4.) : vec4(.632, .060, .0062, 0.);
    float x = (az - b.x) / b.z, y = el / b.y, w = 1., cap = 1.;
    if (b.w < .5) w = y < .55 ? 1. : y < .78 ? .74 : y < .92 ? .46 : .10;                                       // steps, and a mast
    else if (b.w < 1.5) { w = .86; cap = .90 + .10 * sqrt(max(0., 1. - x * x / .74)); }                       // a round head
    else if (b.w < 2.5) w = mix(1., .10, pow(y, 1.7));                                                          // a slender needle
    else if (b.w < 3.5) cap = .86 + .14 * x;                                                                   // a slanted roof
    else if (b.w < 4.5) w = 1. * step(.24, abs(x) + step(y, .30) + step(.70, y) * step(y, .80));                  // twins, joined by a bridge
    else w = y < .62 ? .22 : y < .72 ? .95 * sqrt(max(0., 1. - pow((y - .67) / .05, 2.))) + .2 : .12 * (1.2 - y);     // a tower with a disc
    if (y < cap && abs(x) < w) {
      vec3 wall = mix(vec3(.090, .070, .190), vec3(.230, .165, .330), smoothstep(-1., 1., x));
      float edge = smoothstep(w - .16, w - .04, abs(x)) * step(.3, w);
      c = vec4(wall + windows(vec2(x * 3.4 + 9., el / .00150), float(i) * 13. + 400., 1.) * step(.2, w) + mix(vec3(.55, .42, 1.), vec3(1., .50, .78), hash(vec2(float(i), 2.))) * (.30 * edge + .9 * step(cap - .022, y) * step(.2, w)), 1.);
    }
    if (length(vec2((az - b.x) * 1., el - b.y * cap)) < .0011) c = vec4(1., .45, .55, 1.);
  }
  if (el < .0042 * smoothstep(.66, .42, abs(az - CITY))) {                                      // lamps along the far shore
    float x = az * 420., on = step(.30, hash(vec2(floor(x), 77.)));
    c = vec4(mix(vec3(.07, .05, .15), vec3(1., .74, .48), on * exp(-pow((fract(x) - .5) * 3.4, 2.) - pow((el - .0022) / .0011, 2.))), 1.);
  }
  return c;
}

/** One row of trees: x is how much of the pixel it covers, y light on the branches, z the kind (1 in blossom), w height within the tree. */
vec4 treeRow(float az, float el, float tall, float gap, float seed, float blossoms) {
  float x = az / gap; vec4 best = vec4(0.);
  for (int i = -3; i <= 3; i++) {
    float id = floor(x) + float(i), r = hash(vec2(id, seed)), q = hash(vec2(id, seed + 31.)), h = tall * (.50 + .50 * r);
    float dx = (az - (id + .5 + (q - .5) * .8) * gap) / h, t = el / h;
    if (t > 1.02) continue;
    if (hash(vec2(id, seed + 57.)) < blossoms) {                   // a round crown of blossom
      vec2 d = (vec2(dx, t * .86) - vec2(0., .48)) / vec2(.31, .27); d += (vec2(fbm(d * 3. + id, 3), fbm(d * 3. + id + 9., 3)) - .45) * .55;
      float in_ = 1. - length(d);
      if (in_ > 0.) best = vec4(1., clamp(.25 + .55 * d.y + .40 * d.x + 1.1 * (fbm(vec2(dx, t) * 26. + id, 4) - .42), 0., 1.), 1., t);
      else if (abs(dx) < .016 && t < .4 && best.x < .5) best = vec4(1., .05, 0., t);
      continue;
    }
    float tiers = 9. + 4. * q, f = fract(t * tiers + .25 * sin(dx * 30.)), rag = fbm(vec2(dx * 60. + id * 3., t * 70.), 3);
    float wide = (.205 * pow(1. - t, .85) + .006) * (.52 + .62 * (1. - f)) + (rag - .5) * .045 * (1. - t);
    if (abs(dx) < wide * step(.045, t) + .012) best = vec4(1., clamp(.18 + .45 * f + .65 * dx / max(wide, .01) + .7 * (rag - .45), 0., 1.), 0., t);
  }
  return best;
}
float blob(vec2 p, vec2 c, vec2 r) { p = (p - c) / r; return exp(-dot(p, p)); }
/** soft heaps of cloud: banks behind the city and the peaks, and a few high ones */
float cloud(vec2 p, int n) {
  float cover = .80 * blob(p, vec2(.62, .150), vec2(.26, .050)) + .62 * blob(p, vec2(.20, .125), vec2(.17, .034)) + .66 * blob(p, vec2(-.02, .265), vec2(.17, .040))
    + .70 * blob(p, vec2(-.62, .235), vec2(.24, .050)) + .52 * blob(p, vec2(.30, .345), vec2(.20, .030)) + .55 * blob(p, vec2(-.36, .40), vec2(.20, .040))
    + .55 * blob(p, vec2(.44, .068), vec2(.34, .016)) + .6 * blob(p, vec2(-1.05, .30), vec2(.3, .07)) + .6 * blob(p, vec2(1.10, .27), vec2(.3, .08));
  vec2 q = vec2(p.x * 13., p.y * 25.), w = q; float a = .5, heap = 0.;
  w += (vec2(noise(q * .7), noise(q * .7 + 20.)) - .5) * 1.1;
  for (int i = 0; i < n; i++) { float b = abs(2. * noise(w) - 1.); heap += a * (1. - b * b); w = mat2(1.6, 1.2, -1.2, 1.6) * w + 7.3; a *= .47; }
  return cover * 1.12 + (heap - .62) * 1.15 - .30;
}

vec4 paint(vec2 at) {
  float az = (at.x - .5) * WIDE, el = at.y * at.y * HIGH;
  vec3 c = sky(az, el);

  vec2 p = vec2(az, el);
  float d = cloud(p, 6);
  float a = smoothstep(0., .34, d);
  if (a > 0.) {
    // the moon lights the edges that face it, the city a few from below
    vec2 to = normalize(vec2(MOON_AZ, MOON_EL) - p);
    float lit = clamp((d - cloud(p + to * vec2(.030, .020), 4)) * 1.7 + .24, 0., 1.), near = exp(-dot(p - vec2(MOON_AZ, MOON_EL), p - vec2(MOON_AZ, MOON_EL)) / .16);
    vec3 shade = vec3(.150, .110, .310) + vec3(.20, .08, .13) * exp(-pow((az - CITY) / .5, 2.)) * exp(-el / .14);
    vec3 pale = mix(vec3(.40, .31, .62), vec3(.96, .74, .94), near);
    vec3 body = mix(shade, pale, smoothstep(.10, .85, lit));
    body = mix(pale * .85, body, smoothstep(.0, .45, d));             // thin edges glow
    c = mix(c, body, a * .82);
  }
  float far = 1.;                                                    // see landAlpha
  for (int k = 0; k < 3; k++) {                                      // three far ranges, with fog at the foot of each
    float n = float(k), top = ridgeline(az, n);
    if (el < top) {
      float slope = (ridgeline(az + .004, n) - ridgeline(az - .004, n)) / .008, grain = ridged(vec2(az * 40., (top - el) * 60. + az * 14. * slope) + 9. * n, 4);
      vec3 rock = mix(vec3(.250, .185, .420), vec3(.110, .095, .270), n / 2.) * (.80 + .50 * smoothstep(-.6, .6, -slope) * grain);
      rock += vec3(.26, .17, .30) * smoothstep(.55, .9, grain) * smoothstep(.030, .0, top - el) * smoothstep(.6, -.4, slope);
      c = mix(rock, vec3(.40, .26, .50), .80 * exp(-el / (.030 - .006 * n)) + .05);
      far = landAlpha(2200. - 220. * n);
    }
  }
  vec4 town = city(az, el);
  if (town.w > 0.) { c = mix(town.rgb, vec3(.34, .22, .42), .12); far = landAlpha(FAR); }

  vec3 dir = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  if (el < .36 && (az < .45 || az > .62)) {
    float t = 260., was = t; bool hit = false;
    for (int i = 0; i < 150; i++) {
      vec3 q = vec3(0, 2, 0) + dir * t;
      float gap = q.y - ground(q.xz, 3);
      if (gap < .0) { hit = true; break; }
      was = t; t += clamp(gap * .55, 3., 60.);
      if (t > 2200.) break;
    }
    if (hit) {
      for (int i = 0; i < 6; i++) { float m = .5 * (was + t); vec3 q = vec3(0, 2, 0) + dir * m; if (q.y < ground(q.xz, 3)) t = m; else was = m; }
      vec3 q = vec3(0, 2, 0) + dir * t;
      float e = 1.2 + t * .0010, h = ground(q.xz, 7);
      vec3 n = normalize(vec3(h - ground(q.xz + vec2(e, 0), 7), e, h - ground(q.xz + vec2(0, e), 7)));
      vec3 broad = normalize(vec3(ground(q.xz - vec2(14, 0), 4) - ground(q.xz + vec2(14, 0), 4), 28., ground(q.xz - vec2(0, 14), 4) - ground(q.xz + vec2(0, 14), 4)));
      vec3 S = normalize(SUN);
      // forest: crowns of two sizes, thinner and lower on steep ground, where rock shows
      // laid out as seen from the beach, so they stand upright on any slope
      vec2 face = vec2(az * t, q.y * .80 + t * .22); face += 5. * (vec2(noise(face * .13), noise(face * .13 + 30.)) - .5);
      vec2 big = crowns(face, 6.2), small = crowns(face * mat2(.8, .6, -.6, .8) + 50., 3.4);
      float patches = fbm(q.xz * .012, 4), tuft = fbm(q.xz * .30, 3);
      float woods = smoothstep(.50, .68, broad.y + (patches - .5) * .42 - .10 * smoothstep(110., 210., q.y));
      float crown = clamp(.62 * big.x + .55 * small.x * (.5 + .5 * noise(face * .09)), 0., 1.);
      vec3 leaf = mix(vec3(.060, .110, .150), vec3(.150, .230, .260), smoothstep(.10, .95, crown * .62 + .30 * big.y + .55 * (patches - .45)));
      leaf = mix(leaf, vec3(.27, .23, .40), .45 * smoothstep(.55, .75, patches));                 // sunnier clearings
      // rock: layers that run along the slope, cracks that run down it
      float layers = noise(vec2(q.y * .32 + 3. * noise(q.xz * .03), dot(q.xz, vec2(.02)))), crack = ridged(vec2(dot(q.xz, vec2(.05, .03)), q.y * .012), 4);
      vec3 rock = mix(vec3(.215, .195, .235), vec3(.50, .435, .43), .55 * layers + .45 * tuft) * (.62 + .60 * crack);
      rock = mix(rock, leaf, .35 * smoothstep(.45, .7, tuft));
      float snow = smoothstep(.34, .60, broad.y * .55 + n.y * .35 + .30 * (tuft - .5)) * smoothstep(95., 175., q.y + 70. * (patches - .5));
      rock = mix(rock, vec3(.92, .86, 1.02), .92 * snow); woods *= 1. - snow;
      // light: the moon, with the shadow one ridge throws on the next, and the sky from above
      float shade = 1.;
      for (float s = 9.; s < 520.; s *= 1.33) { vec3 at = q + S * s; shade = min(shade, .5 + 7. * (at.y - ground(at.xz, 4)) / s); }
      shade = smoothstep(0., 1., clamp(shade, 0., 1.));
      float sun = clamp(dot(normalize(mix(n, broad, .35 * woods)), S), 0., 1.);
      float lump = mix(1., (.52 + .80 * crown) * (.72 + .56 * fbm(face * .045, 4)), woods);
      float hollow = smoothstep(.02, .55, ridged(q.xz * .0052, 4));
      vec3 light = vec3(.30, .27, .66) * (.40 + .55 * hollow) * (.6 + .4 * n.y) + vec3(1.18, .96, 1.46) * sun * shade * 1.6;
      vec3 k = mix(rock * vec3(.95, 1., 1.15), mix(leaf, vec3(dot(leaf, vec3(.33))), .45) * vec3(.95, 1.12, 1.55), woods) * light * lump;
      // air: blue, warmer toward the city, thicker low down
      vec3 haze = mix(vec3(.190, .165, .400), vec3(.38, .24, .46), smoothstep(-.35, .36, az));
      k = mix(k, haze, clamp(1. - exp(-pow(t / 1900., 1.5)), 0., 1.));
      k = mix(k, haze * 1.15, .62 * exp(-q.y / 30.) * smoothstep(400., 1000., t));
      c = k; far = landAlpha(t);
    }
  }
  // the forest at the foot of the mountains: six rows, each nearer, taller and darker, with fog between them
  for (int k = 0; k < 6; k++) {
    float n = float(k), end = .235 - .100 * n, reach = smoothstep(end, end - .34 - .05 * n, az);
    float tall = (.013 + .0022 * n * n + .006 * n) * (.35 + .65 * reach) * (.86 + .28 * noise(vec2(az * 9., n)));
    if (az > end || el > tall * 1.03) continue;
    vec4 tree = treeRow(az, el, tall, .0040 + .0021 * n + .0004 * n * n, 11. + 7. * n, k < 3 ? 0. : k == 5 ? .20 : .10);
    if (tree.x < .5) continue;
    float near = n / 5.;
    vec3 pine = mix(mix(vec3(.150, .135, .330), vec3(.030, .040, .105), near), mix(vec3(.340, .290, .560), vec3(.200, .250, .420), near), tree.y * tree.y);
    vec3 bloom = mix(vec3(.330, .130, .340), vec3(1., .620, .800), tree.y);
    c = mix(mix(pine, bloom, tree.z), vec3(.330, .240, .490), (.55 * (1. - near) + .10) * exp(-el / (.010 + .004 * n)) + .22 * (1. - near));
    far = landAlpha(k == 5 ? 200. : 1000. - 150. * n);
  }
  return vec4(c, far);                          // never below half: a browser drops the color of fully clear pixels
}
void main() {
  vec3 sum = vec3(0.); float far = 1.;          // the middle says how far it is, four looks around it give clean edges
  for (int i = 0; i < 5; i++) {
    vec4 one = paint(vUv + (i == 0 ? vec2(0.) : uPixel * (vec2((i - 1) & 1, (i - 1) >> 1) * .5 - .25 + vec2(.1, -.1) * (float((i - 1) & 1) - .5))));
    if (i == 0) far = one.a; else sum += one.rgb;
  }
  gl_FragColor = vec4(sum / 4., far);
}
`;

const WIDTH = Number(new URLSearchParams(location.search).get('width') ?? 4096), HEIGHT = (WIDTH * 3) / 8, STEP = 64;       // small tiles, so no single draw takes the driver too long
const renderer = new THREE.WebGLRenderer(), target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { depthBuffer: false });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: PAINT, uniforms: { uPixel: { value: new THREE.Vector2(1 / WIDTH, 1 / HEIGHT) } }, depthTest: false }));
quad.frustumCulled = false;
const scene = new THREE.Scene().add(quad), camera = new THREE.Camera(), pixels = new Uint8Array(WIDTH * HEIGHT * 4);
target.scissorTest = true;
for (let y = 0; y < HEIGHT; y += STEP) for (let x = 0; x < WIDTH; x += STEP) {
  target.scissor.set(x, y, STEP, STEP);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, x, y, 1, 1, pixels);                 // wait for it
  if (x === 0) await new Promise((r) => setTimeout(r));                         // and let the browser breathe
}
renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
const canvas = document.createElement('canvas'), image = new ImageData(WIDTH, HEIGHT);
canvas.width = WIDTH;
canvas.height = HEIGHT;
for (let y = 0; y < HEIGHT; y++) image.data.set(pixels.subarray((HEIGHT - 1 - y) * WIDTH * 4, (HEIGHT - y) * WIDTH * 4), y * WIDTH * 4);
canvas.getContext('2d')!.putImageData(image, 0, 0);
(window as unknown as { picture: string }).picture = canvas.toDataURL('image/webp', 0.94);
