/** Sand, waterline and sea: one large plane that decides per pixel what it is. */
import * as THREE from 'three';
import { DREAM, NOISE, PANORAMA } from './glsl';

const FULL = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

/** A repeating tile of trampled sand: slope in xy, height in z. */
const TILE = /* glsl */ `
varying vec2 vUv;
${NOISE}
float wrapNoise(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(mod(i, n)), hash(mod(i + vec2(1, 0), n)), f.x), mix(hash(mod(i + vec2(0, 1), n)), hash(mod(i + 1., n)), f.x), f.y);
}
float height(vec2 u) {
  float bend = 1.5 * wrapNoise(u * 4., 4.) + .5 * wrapNoise(u * 11. + 3., 11.), crest = .5 + .5 * sin(6.2832 * (u.y * 24. + u.x * 5. + bend));
  float h = .34 * pow(crest, 1.5) * (.35 + .9 * wrapNoise(u * 5. + 9., 5.)) + .42 * wrapNoise(u * 6., 6.) + .22 * wrapNoise(u * 17., 17.) + .05 * wrapNoise(u * 60., 60.) + .025 * wrapNoise(u * 190., 190.);
  vec2 g = u * 15., c = floor(g);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = mod(c + vec2(x, y), 15.);
    vec2 at = c + vec2(x, y) + .5 + .75 * (vec2(hash(id), hash(id + 31.)) - .5);
    float a = 6.283 * hash(id + 57.), s = .75 + .5 * hash(id + 83.);
    vec2 d = mat2(cos(a), -sin(a), sin(a), cos(a)) * (g - at + .16 * (vec2(wrapNoise(u * 45., 45.), wrapNoise(u * 45. + 9., 45.)) - .5)) / s;
    float r = length(d * vec2(1.9, 3.2));
    h += .16 * smoothstep(.75, 1.15, r) * smoothstep(1.9, 1.15, r) - .62 * smoothstep(1.1, .25, r) * step(.86, hash(id + 11.));
  }
  return h;
}
void main() {
  float e = 1. / 1024., h = height(vUv);
  gl_FragColor = vec4((h - height(vUv + vec2(e, 0))) * 7. + .5, (h - height(vUv + vec2(0, e))) * 7. + .5, h * .5 + .4, 1.);
}
`;

/** A repeating tile for the small things: slope of the ripples in xy, sand grains in z, foam bubbles in w. */
const DETAIL = /* glsl */ `
varying vec2 vUv;
${NOISE}
float cells(vec2 u, float n) {       // 1 on the walls between bubbles
  vec2 g = u * n, c = floor(g); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 at = c + vec2(x, y), id = mod(at, n), away = at + vec2(hash(id + 3.), hash(id + 47.)) - g;
    float d = dot(away, away);
    if (d < a) { b = a; a = d; } else b = min(b, d);
  }
  return 1. - smoothstep(-.05, .46, sqrt(b) - sqrt(a));
}
void main() {
  vec2 slope = vec2(0);
  for (int i = 0; i < 44; i++) {     // many small waves, mostly heading for the beach, each fitting the tile
    float k = float(i), size = 2. + 22. * pow(k / 43., 1.4), a = (hash(vec2(k, 5.)) - .5) * 2.6;
    vec2 way = floor(size * vec2(cos(a), sin(a)) + .5);
    slope += way / length(way) * cos(6.2832 * (dot(way, vUv) + hash(vec2(k, 9.)))) * pow(size, -.35);
  }
  float grain = .6 * hash(floor(vUv * 512.)) + .4 * hash(floor(vUv * 256.) + 71.);
  gl_FragColor = vec4(slope * .085 + .5, grain, max(cells(vUv, 9.), .75 * cells(vUv + .37, 21.)));
}
`;

const VERT = /* glsl */ `void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

const FRAG = /* glsl */ `
uniform sampler2D uPano, uSand, uDetail;
uniform float uSqueeze, uBright, uWave, uLamp, uTurn, uSoft;
uniform vec4 uShadow;          // x, z, half length, strength
uniform vec3 uTent, uCorner[4];
uniform vec2 uSize;
${NOISE}${DREAM}${PANORAMA}
vec3 mirror(float az, float el, float lod) {
  vec3 c = textureLod(uPano, panorama(az, el, uSqueeze), lod).rgb;
  if (uSoft > .5) {            // smear upward, like a long exposure
    c += textureLod(uPano, panorama(az, el * 1.5 + .012, uSqueeze), lod).rgb;
    c += textureLod(uPano, panorama(az, el * 2.1 + .03, uSqueeze), lod + .5).rgb;
    c /= 3.;
  }
  return c + blush(az * uSqueeze, el) * .8;
}
void main() {
  // Follow the view down to the ground. Positions handed over from the corners of so large a plane are
  // centimetres off, differently in every frame, which makes the whole beach swim.
  vec2 at = gl_FragCoord.xy / uSize;
  vec3 v = mix(mix(uCorner[0], uCorner[1], at.x), mix(uCorner[2], uCorner[3], at.x), at.y);
  v *= cameraPosition.y / max(-v.y, 1e-5);
  vec3 ground = vec3(cameraPosition.x + v.x, 0., cameraPosition.z + v.z); float far = length(v.xz); v = normalize(v);
  float az = atan(v.x, -v.z), el = asin(-v.y);
  float z = ground.z;
  // distance to the waterline: negative on the sand. Its small bends fade out far away, where they would look like teeth
  float line = 2.05 + .33 * z / uSqueeze + .95 * sin(z * .085 + .5) * smoothstep(60., 0., -z) + (.16 * sin(z * .72 + 1.) + .07 * sin(z * 1.9)) * exp(-far * .06);
  // four waves a loop run up the sand and back, so the loop has no seam
  float swash = .17 * sin(uTurn * 4. + z * .16) + .07 * sin(uTurn * 6. - z * .37), reach = ground.x - line + .22;
  float d = ground.x - line + swash, thin = 1. + far * .035, turns = uTurn / 6.28318;

  // sand
  vec2 q = ground.xz;
  vec3 s1 = texture2D(uSand, q / 6.4).xyz, s2 = texture2D(uSand, mat2(.8, .6, -.6, .8) * q / 10.7 + .37).xyz;
  float fade = exp(-far / 34.), damp = smoothstep(-1.3 * thin, -.12, reach);
  float fine = texture2D(uDetail, q / 1.3).z - .5, coarse = texture2D(uDetail, mat2(.6, .8, -.8, .6) * q / 4.1).z - .5;
  vec2 slope = ((s1.xy - .5) * .50 + (s2.xy - .5) * .34) * 2. * fade * (1. - .95 * damp);
  vec3 n = normalize(vec3(slope.x, .62, slope.y));
  float sun = clamp((dot(n, normalize(vec3(.72, .42, -.55))) + .22) / 1.22, 0., 1.);
  float hollow = mix(.80, clamp(.45 + .8 * mix(s1.z, s2.z, .4), 0., 1.08), fade * (1. - damp));
  vec3 grain = mix(vec3(.62, .60, .66), vec3(.76, .74, .80), clamp(fbm(q * .35, 3) * 1.1 - .05, 0., 1.));
  grain *= 1. + (.42 * fine + .34 * coarse) * (1. - .55 * damp);
  vec3 sand = grain * (vec3(.115, .150, .275) + vec3(.30, .38, .58) * sun * 1.05) * (.66 + .44 * hollow);
  sand += vec3(1., .74, .92) * smoothstep(.40, .5, fine) * sun * .30 * exp(-far / 7.) * (1. - damp);   // glinting grains
  sand = mix(sand, vec3(.17, .20, .36), .45 * (1. - exp(-far / 90.)));
  // wet sand is darker, and shines more the flatter one looks at it
  float facing = pow(1. - clamp(el, 0., 1.), 4.);
  vec3 shine = mirror(az + slope.x * .1, el * .95 + .01 + .03 * fine, 3.6);
  sand = mix(sand, mix(sand * vec3(.60, .56, .57), shine, .16 + .50 * facing * smoothstep(.45, 1., damp)), damp * .95);
  float tent = exp(-dot(ground - uTent, ground - uTent) / 26.);
  sand += vec3(1., .55, .42) * tent * uLamp * .60;
  vec2 sh = (ground.xz - uShadow.xy) / vec2(uShadow.z, uShadow.z * .42);
  float shade = uShadow.w * exp(-dot(sh, sh) * 1.5);
  sand *= 1. - shade * vec3(.62, .60, .50);

  // sea: ripples of three sizes, all moving a whole number of tiles in one loop
  vec2 r1 = texture2D(uDetail, q / 9. + vec2(-1., 0.) * turns * 2.).xy - .5;
  vec2 r2 = texture2D(uDetail, mat2(.8, .6, -.6, .8) * q / 3.7 + vec2(-3., 1.) * turns).xy - .5;
  vec2 r3 = texture2D(uDetail, mat2(.8, -.6, .6, .8) * q / 31. + vec2(-1., -0.) * turns).xy - .5;
  float open = smoothstep(.1, 5., d);
  vec2 lean = (r1 * .20 + r2 * .13 + r3 * .22) * (.30 + .70 * open);
  // low waves roll in and die at the edge
  float along = 1.3 * noise(vec2(z * .10, 3.)) + .35 * noise(vec2(z * .45, 8.)), roll = fract(d / 4.6 + turns * 4. + along);
  float crest = smoothstep(0., .16, roll) * smoothstep(.62, .16, roll), high = smoothstep(.2, 1.3, d) * smoothstep(21., 7., d) * exp(-far / 60.);
  lean.x += (smoothstep(.0, .08, roll) * smoothstep(.17, .08, roll) * -.26 + smoothstep(.16, .3, roll) * smoothstep(.6, .3, roll) * .09) * high;
  vec3 up = normalize(vec3(-lean.x, 1., -lean.y)), back = reflect(v, up);
  float skim = pow(1. - clamp(dot(-v, up), 0., 1.), 4.);
  vec3 seen = mirror(atan(back.x, -back.z), abs(asin(clamp(back.y, -1., 1.))) + .004, 2.6);
  float depth = 1. - exp(-max(d, 0.) * .34);
  vec3 under = mix(sand * vec3(.80, .92, .88), vec3(.090, .210, .360), smoothstep(0., .55, depth));
  under = mix(under, vec3(.030, .060, .185), smoothstep(.45, 1., depth)) * (1. + .55 * crest * high);
  under += vec3(.16, .20, .40) * smoothstep(.02, .12, roll) * smoothstep(.34, .12, roll) * high;       // moonlight through the back of each wave
  vec3 sea = mix(under, seen, clamp(.10 + .92 * skim, 0., .95) * smoothstep(-.1, 1.2, d));
  float off = (az * uSqueeze - MOON_AZ) / uSqueeze;
  float path = exp(-pow(off / (.030 + .12 * el), 2.)) + .34 * exp(-pow(off / (.10 + .32 * el), 2.));
  // where a pixel covers several ripples, their glitter blends instead of breaking into blocks
  float ripple = r1.y * .7 + r2.x * .8 + r3.x * .5, blend = clamp(fwidth(ripple) * 1.5, 0., .5), glint = smoothstep(.02 - blend, .17 + blend, ripple);
  sea += vec3(.92, .72, 1.) * path * (.40 + .30 * uBright) * mix(.62, .22 + 1.75 * glint, exp(-far / 120.)) * smoothstep(.62, .02, el);
  // the lights of the city stand in the water as long, broken columns
  vec3 lamps = textureLod(uPano, panorama(az + lean.x * .05, .014, uSqueeze), 2.2).rgb + textureLod(uPano, panorama(az + lean.y * .08, .034, uSqueeze), 2.6).rgb;
  sea += max(lamps - vec3(.62, .50, .84), 0.) * vec3(1.25, .85, .80) * exp(-el / .075) * (.45 + 1.1 * glint) * smoothstep(.10, .24, az * uSqueeze) * smoothstep(1., 9., d);
  sea *= 1. - .45 * shade;

  // foam: a lacy edge, thin webs left behind it, and a line on each rolling wave
  vec2 drift = vec2(r2.x, r1.y) * .10;
  float web = texture2D(uDetail, q / 2.6 + drift + .02 * sin(uTurn)).w, soft = fbm(vec2(d * .9, z * .45) + vec2(0., .5 * sin(uTurn)), 3);
  float near = exp(-far / 40.);
  web = mix(.55, web, near);
  vec3 c = mix(sand, sea, smoothstep(-.06 * thin, .16 * thin, d));
  float foam = exp(-pow((d - .10) / (.13 * thin), 2.)) * (.55 + .55 * web)
    + smoothstep(.0, .2, d) * exp(-d / (.9 * thin)) * smoothstep(.30, .75, web * .75 + soft * .5) * .75
    + smoothstep(.03, .10, roll) * smoothstep(.30, .11, roll) * high * smoothstep(.34, .80, soft + .45 * web) * .95;
  c = mix(c, (vec3(.62, .56, .84) * (.80 + .20 * web) + vec3(.16, .12, .30) * exp(-far / 26.)), clamp(foam, 0., .93) * smoothstep(-.25 * thin, .04, d) * exp(-far / 260.));

  // a little light always sleeps in the wet edge, and wakes in patches
  float asleep = smoothstep(.40, .72, noise(vec2(z * .55, 5. + .8 * sin(uTurn))));
  c += vec3(.42, .40, 1.) * asleep * (.42 * exp(-pow((d - .12) / (.16 * thin), 2.)) + .13 * exp(-pow((d - .2) / (.9 * thin), 2.))) * exp(-far / 70.) * (.55 + .6 * web);
  // glowing plankton: a blue line that runs from the front of the beach to the mountains
  if (uWave > 0.) {
    float s = log(max(1., 8. - z)) / log(170.), head = .30 + uWave * 1.0, tail = head - s;
    float run = smoothstep(-.03, .02, tail) * exp(-max(tail, 0.) * 2.6) * smoothstep(1., .72, uWave);
    c += vec3(.80, .46, 1.) * run * (1.25 * exp(-pow((d - .2) / (.24 * thin), 2.)) + .42 * exp(-pow((d - .2) / (1.15 * thin), 2.)));
  }
  vec3 air = textureLod(uPano, panorama(az, .002, uSqueeze), 1.).rgb;
  c = mix(c, air, .55 * smoothstep(250., 3500., far) * smoothstep(-.35, -.30, az * uSqueeze));
  c = finish(dream(c), uBright);
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}
`;

function paintTile(renderer: THREE.WebGLRenderer, size: number, fragmentShader: string): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(size, size, {
    generateMipmaps: true, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, depthTest: false }));
  quad.frustumCulled = false;
  renderer.setRenderTarget(target);
  renderer.render(new THREE.Scene().add(quad), new THREE.Camera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
  return target;
}

export function createShore(renderer: THREE.WebGLRenderer, panorama: THREE.Texture, corners: THREE.Vector3[]) {
  const tile = paintTile(renderer, 1024, TILE), detail = paintTile(renderer, 512, DETAIL);
  const uniforms = {
    uPano: { value: panorama }, uSand: { value: tile.texture }, uDetail: { value: detail.texture }, uSqueeze: { value: 1 }, uBright: { value: 0 }, uWave: { value: 0 },
    uLamp: { value: 0 }, uTurn: { value: 0 }, uSoft: { value: 1 }, uShadow: { value: new THREE.Vector4() }, uTent: { value: new THREE.Vector3() },
    uCorner: { value: corners }, uSize: { value: new THREE.Vector2() },
  };
  const plane = new THREE.PlaneGeometry(120000, 60100).rotateX(-Math.PI / 2).translate(0, 0, -30000);
  const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms }));
  mesh.frustumCulled = false;
  return { mesh, uniforms, dispose() { tile.dispose(); detail.dispose(); plane.dispose(); mesh.material.dispose(); } };
}
