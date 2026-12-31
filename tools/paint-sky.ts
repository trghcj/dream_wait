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
const int PEAKS = 15;
vec4 peak(int i) {
  if (i == 0) return vec4(-.200, 1000., 212., 430.);
  if (i == 1) return vec4(-.270, 930., 112., 330.);
  if (i == 2) return vec4(-.015, 1500., 232., 720.);
  if (i == 3) return vec4(-.430, 1300., 250., 620.);
  if (i == 4) return vec4(-.590, 1200., 190., 560.);
  if (i == 5) return vec4(-.120, 560., 47., 230.);
  if (i == 6) return vec4(.060, 1700., 150., 420.);
  if (i == 7) return vec4(.140, 1800., 74., 230.);
  if (i == 8) return vec4(.205, 1900., 34., 130.);
  if (i == 9) return vec4(-.840, 1250., 215., 640.);
  if (i == 10) return vec4(-1.12, 1150., 200., 640.);
  if (i == 11) return vec4(-1.36, 1150., 170., 640.);
  if (i == 12) return vec4(-.330, 600., 40., 260.);
  if (i == 13) return vec4(-.560, 640., 48., 300.);
  return vec4(-.900, 640., 52., 380.);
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
    if (d < 1.) h = max(h, k.z * pow(1. - d, 1.12)) + .12 * min(h, k.z * (1. - d)) * (1. - d);
  }
  float r = ridged(p * .0052, n), gully = ridged(p * .0150 + warp * .02 + 9., n - 1);
  return h * (.58 + .56 * r + .26 * gully) - 3.;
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

vec3 sky(float az, float el) {
  float town = exp(-pow((az - CITY) / .50, 2.));
  vec3 c = mix(vec3(.150, .200, .370), vec3(.065, .105, .265), smoothstep(0., .24, el));
  c = mix(c, vec3(.022, .040, .135), smoothstep(.18, .85, el));
  c += vec3(.42, .22, .20) * town * exp(-el / .050) + vec3(.13, .07, .15) * town * exp(-el / .17);   // the city lights the haze above it
  // the milky way, rising from the mountains
  vec2 p = vec2(az + .30, el - .34), way = vec2(dot(p, vec2(.62, .785)), dot(p, vec2(-.785, .62)));
  float band = exp(-pow(way.y / (.11 + .03 * way.x), 2.)) * smoothstep(-.60, .0, way.x + .15);
  float dust = fbm(way * vec2(9., 16.) + 3., 5), dark = smoothstep(.42, .70, fbm(way * vec2(7., 26.) + 60., 4)) * exp(-pow(way.y / .05, 2.));
  c += band * (vec3(.10, .13, .24) + vec3(.22, .14, .26) * smoothstep(.45, .75, dust)) * (.35 + 1.1 * dust) * (1. - .75 * dark);
  return c;
}

/** the skyline on the other side of the bay: color, and in w whether there is a building */
vec4 city(float az, float el) {
  vec4 c = vec4(0.);
  for (int l = 0; l < 3; l++) {
    float n = float(l), wide = .0125 - .0022 * n, x = (az + n * .0047) / wide, id = floor(x), r = hash(vec2(id, 11. + n)), q = hash(vec2(id, 47. + n));
    float spread = exp(-pow((az - CITY + .02) / (.17 + .05 * n), 2.));
    float tall = (.0045 + .056 * spread * (.22 + .78 * r * r) * (1. - .20 * n)) * step(abs(az - CITY), .34 + .16 * q);
    float side = abs(fract(x) - .5), half_ = .33 + .16 * q;
    if (r > .80) half_ *= mix(1., .55, step(tall * .72, el));                    // some towers step back near the top
    if (el < tall && side < half_) {
      vec2 w = vec2(fract(x) * 5., el / .00165), cell = floor(w), in_ = fract(w);
      float lit = step(.50 + .22 * q, hash(cell + vec2(id * 7. + n * 131., 3.))), pane = smoothstep(.12, .24, in_.x) * smoothstep(.94, .80, in_.x) * smoothstep(.14, .30, in_.y) * smoothstep(.92, .76, in_.y);
      vec3 lamp = mix(vec3(1., .74, .40), vec3(.60, .82, 1.), step(.72, hash(vec2(id + cell.y, n + 9.))));
      vec3 wall = mix(vec3(.060, .075, .150), vec3(.120, .125, .215), .35 * n + .4 * fract(x));
      c = vec4(wall + lamp * lit * pane * (.42 + .58 * hash(cell + 17.)) * (1. - .16 * n), 1.);
      if (r > .74 && tall - el < .0011) c.rgb = mix(vec3(.25, .60, 1.), vec3(1., .35, .55), step(.5, q));      // colored roofs
    }
    if (r > .90 && tall > .012 && el < tall + .010 && el >= tall && side < .035) c = vec4(vec3(.20, .16, .24) + vec3(1., .16, .14) * step(tall + .0086, el), 1.);
  }
  if (el < .0042 * smoothstep(.62, .40, abs(az - CITY))) {                                      // lamps along the far shore
    float x = az * 420., on = step(.35, hash(vec2(floor(x), 77.)));
    c = vec4(mix(vec3(.05, .06, .12), vec3(1., .72, .38), on * exp(-pow((fract(x) - .5) * 3.4, 2.) - pow((el - .0022) / .0011, 2.))), 1.);
  }
  return c;
}
float blob(vec2 p, vec2 c, vec2 r) { p = (p - c) / r; return exp(-dot(p, p)); }
float cloud(vec2 p, int n) {
  float cover = .74 * blob(p, vec2(.36, .335), vec2(.20, .075)) + .66 * blob(p, vec2(-.30, .27), vec2(.24, .055))
    + .42 * blob(p, vec2(.24, .165), vec2(.17, .030)) + .42 * blob(p, vec2(.50, .105), vec2(.18, .020))
    + .34 * blob(p, vec2(.05, .20), vec2(.16, .03)) + .30 * blob(p, vec2(-.52, .40), vec2(.20, .05))
    + .42 * blob(p, vec2(.03, .43), vec2(.12, .030)) + .5 * blob(p, vec2(-.95, .3), vec2(.3, .1)) + .5 * blob(p, vec2(1., .25), vec2(.3, .1))
    + .34 * blob(p, vec2(.36, .062), vec2(.20, .011));
  vec2 q = vec2(p.x * 7.5, p.y * 17.);
  q += (vec2(fbm(q * .8, 3), fbm(q * .8 + 20., 3)) - .45) * 1.5;
  return cover + (fbm(q, n) - .5) * 1.25 - .23;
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
    vec3 shade = vec3(.070, .100, .215) + vec3(.13, .07, .09) * exp(-pow((az - CITY) / .5, 2.)) * exp(-el / .14);
    vec3 pale = mix(vec3(.20, .27, .47), vec3(.62, .73, .96), near);
    vec3 body = mix(shade, pale, smoothstep(.10, .85, lit));
    body = mix(pale * .85, body, smoothstep(.0, .45, d));             // thin edges glow
    c = mix(c, body, a * .82);
  }
  float far = 1.;                                                    // see landAlpha
  vec4 town = city(az, el);
  if (town.w > 0.) { c = mix(town.rgb, vec3(.24, .20, .32), .16); far = landAlpha(FAR); }

  vec3 dir = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  if (el < .30 && az < .45) {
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
      vec3 leaf = mix(vec3(.055, .155, .095), vec3(.19, .33, .115), smoothstep(.10, .95, crown * .62 + .30 * big.y + .55 * (patches - .45)));
      leaf = mix(leaf, vec3(.30, .38, .13), .45 * smoothstep(.55, .75, patches));                 // sunnier clearings
      // rock: layers that run along the slope, cracks that run down it
      float layers = noise(vec2(q.y * .32 + 3. * noise(q.xz * .03), dot(q.xz, vec2(.02)))), crack = ridged(vec2(dot(q.xz, vec2(.05, .03)), q.y * .012), 4);
      vec3 rock = mix(vec3(.215, .195, .235), vec3(.50, .435, .43), .55 * layers + .45 * tuft) * (.62 + .60 * crack);
      rock = mix(rock, leaf, .35 * smoothstep(.45, .7, tuft));
      // light: the moon, with the shadow one ridge throws on the next, and the sky from above
      float shade = 1.;
      for (float s = 9.; s < 520.; s *= 1.33) { vec3 at = q + S * s; shade = min(shade, .5 + 7. * (at.y - ground(at.xz, 4)) / s); }
      shade = smoothstep(0., 1., clamp(shade, 0., 1.));
      float sun = clamp(dot(normalize(mix(n, broad, .35 * woods)), S), 0., 1.);
      float lump = mix(1., (.52 + .80 * crown) * (.72 + .56 * fbm(face * .045, 4)), woods);
      float hollow = smoothstep(.02, .55, ridged(q.xz * .0052, 4));
      vec3 light = vec3(.24, .34, .66) * (.40 + .55 * hollow) * (.6 + .4 * n.y) + vec3(.80, 1.02, 1.50) * sun * shade * 1.5;
      vec3 k = mix(rock * vec3(.95, 1., 1.15), mix(leaf, vec3(dot(leaf, vec3(.33))), .45) * vec3(.95, 1.12, 1.55), woods) * light * lump;
      // air: blue, warmer toward the city, thicker low down
      vec3 haze = mix(vec3(.110, .165, .330), vec3(.27, .21, .33), smoothstep(-.10, .36, az));
      k = mix(k, haze, clamp(1. - exp(-pow(t / 1900., 1.5)), 0., 1.));
      k = mix(k, haze, .30 * exp(-q.y / 24.));
      c = k; far = landAlpha(t);
    }
  }
  // the row of trees behind the beach, tall on the left, ending where the water starts
  float reach = clamp((-.335 - az) / .55, 0., 1.);
  if (az < -.325) {
    float x = az * 260.;
    float crown = 0.;
    for (int i = -2; i <= 2; i++) {
      float id = floor(x * .5) + float(i), r = hash(vec2(id, 3.));
      float cx = (id + .5 + (r - .5) * .7) * 2., wide = .9 + .9 * r;
      crown = max(crown, (.75 + .5 * hash(vec2(id, 9.))) * sqrt(max(0., 1. - pow((x - cx) / wide, 2.))));
    }
    float tall = (.0075 + .060 * pow(reach, .8)) * (.45 + .6 * crown) + (fbm(vec2(x * 2.4, el * 900.), 3) - .45) * .008;
    if (el < tall) {
      float f = fbm(vec2(x * 1.6, el * 420.), 4), top = el / tall;
      c = mix(vec3(.008, .020, .040), vec3(.050, .095, .140), smoothstep(.25, .8, f * .8 + top * .35)) * (.75 + .5 * top);
      far = landAlpha(200.);
    }
  }
  return vec4(c, far);                          // never below half: a browser drops the color of fully clear pixels
}
void main() {
  gl_FragColor = paint(vUv);
  vec3 sum = vec3(0.);                          // four looks at each pixel, for clean edges
  for (int i = 0; i < 4; i++) sum += paint(vUv + uPixel * (vec2(i & 1, i >> 1) * .5 - .25 + vec2(.1, -.1) * (float(i & 1) - .5))).rgb;
  gl_FragColor.rgb = sum / 4.;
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
