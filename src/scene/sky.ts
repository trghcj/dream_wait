/** The night sky, clouds, mountains, the far city and trees. They are one wide picture, painted by tools/paint-sky.ts. */
import * as THREE from 'three';
import { DREAM, NOISE, PANORAMA } from './glsl';

const FULL = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`;

const DRAW = /* glsl */ `
uniform sampler2D uPano; uniform float uSqueeze, uBright, uTime, uPulse, uStar; uniform vec2 uBeat; uniform vec3 uCorner[4]; varying vec2 vUv;
${NOISE}${DREAM}${PANORAMA}
/** Stars of one size, n of them to a radian; px is the angle one pixel covers. */
float stars(vec2 at, float n, float share, float px) {
  vec2 g = at * n, c = floor(g); float r = hash(c + 3.);
  if (r > share) return 0.;
  vec2 d = (fract(g) - .5 - .6 * (vec2(hash(c + 17.), hash(c + 41.)) - .5)) / n;
  float wide = max(px * .75, .00045), big = hash(c + 71.);
  return exp(-dot(d, d) / (wide * wide)) * (.25 + 1.1 * big * big * big) * (.72 + .28 * sin(uTime * (1. + 3. * hash(c + 5.)) + 40. * r));
}
void main() {
  vec3 v = normalize(mix(mix(uCorner[0], uCorner[1], vUv.x), mix(uCorner[2], uCorner[3], vUv.x), vUv.y));
  float az = atan(v.x, -v.z), el = asin(v.y);
  // detail level from the width alone: the height is a square root, whose slope blows up at the horizon
  float lod = max(0., log2(fwidth(az) * uSqueeze / WIDE * float(textureSize(uPano, 0).x)));
  // the row of trees at the left sways, most at the top
  float sway = .0011 * smoothstep(-.30, -.40, az * uSqueeze) * smoothstep(0., .05, el) * smoothstep(.10, .06, el) * (sin(uTime * 1.1 + az * 40.) + .5 * sin(uTime * 2.3 + az * 95.));
  vec4 p = textureLod(uPano, panorama(az + sway, el, uSqueeze), lod);
  vec2 s = vec2((az * uSqueeze - MOON_AZ) / uSqueeze, el - MOON_EL);
  float r = length(s), px = length(dFdy(v));
  float open = smoothstep(.93, 1., p.a);           // 1 in the free sky, 0 on land
  vec3 c = p.rgb;
  if (open > 0.) {                                 // clouds drift, but never across a ridge
    vec2 from = panorama(az + .035 * sin(uTime * .045) + .004 * sin(uTime * .21 + el * 30.), el, uSqueeze);
    // a coarser look at the land keeps clear of its edges, on both sides
    float clear = min(textureLod(uPano, panorama(az, el, uSqueeze), lod + 3.).a, textureLod(uPano, from, lod + 3.).a);
    c = mix(c, textureLod(uPano, from, lod).rgb, smoothstep(.985, 1., clear));
    float thin = smoothstep(.62, .22, dot(c, vec3(.33)) + .5 * max(0., c.b - .5)) * open;       // clouds hide the stars
    vec2 at = vec2(az * cos(el * .8), el);
    if (thin > 0. && el > .01) {
      float field = stars(at, 34., .30, px) * 1.5 + stars(at + 3., 80., .34, px) * .85 + stars(at + 7., 170., .30, px) * .45;
      c += mix(vec3(.76, .88, 1.), vec3(1., .80, .94), hash(floor(at * 34.) + 9.)) * field * thin * smoothstep(.01, .16, el) * smoothstep(.035, .16, r) * (1. + .6 * uBright + .5 * uPulse);
    }
    // veils of rose and blue light, slowly changing places
    float veil = fbm(vec2(az * 2.2 + uTime * .012, el * 5. - uTime * .008) + 3., 4), other = fbm(vec2(az * 2.6 - uTime * .010, el * 4.) + 21., 4);
    c += open * smoothstep(.02, .20, el) * (vec3(.26, .09, .20) * smoothstep(.46, .78, veil) + vec3(.03, .15, .28) * smoothstep(.44, .80, other)) * (.75 + .25 * uPulse);
    c += open * blush(az * uSqueeze, el);
    // a shooting star when the pistol is whole
    if (uStar > 0.) {
      vec2 way = normalize(vec2(-.88, -.30)), from = vec2(.34 / uSqueeze, .47) + way * uStar * .62, d = vec2(az, el) - from;
      float back = -dot(d, way), off = abs(dot(d, vec2(-way.y, way.x)));
      c += vec3(1., .80, .95) * 1.6 * open * step(0., back) * exp(-back / .085) * exp(-pow(off / (px * 1.1 + .0011 * exp(-back / .03)), 2.)) * sin(3.1416 * uStar);
    }
  }
  if (open < 1.) {
    float metres = metresOf(p.a), x = metres * sin(az * uSqueeze), y = metres * tan(max(el, 0.)), land = 1. - open;
    float hill = smoothstep(260., 420., metres) * step(metres, 2260.);   // not the trees on the beach, nor the city
    // the city: some windows flicker, and all of them swell with the beat
    float town = land * step(2260., metres), lamps = smoothstep(.22, .60, max(c.r, c.b));
    vec2 pane = floor(vec2(az * uSqueeze * 420., el * 620.));
    c *= 1. + town * lamps * (.35 + .75 * uPulse + .5 * uBright - .55 * step(.93, noise(vec2(hash(pane) * 90., uTime * .35))));
    // shadows of clouds wander over the slopes
    float shadow = smoothstep(.36, .60, fbm(vec2(x, metres * 1.4) * .0030 + uTime * vec2(.026, .010), 3));
    c *= mix(1., mix(1.16, .66, shadow), land * hill);
    // mist rolls through the valleys, and thinly around the far peaks
    float puffs = fbm(vec2(x * .0085 - uTime * .035, y * .030 + metres * .004), 4);
    float low = exp(-pow((y - 20.) / 26., 2.)) * smoothstep(420., 900., metres), high = .55 * exp(-pow((y - 105.) / 24., 2.)) * smoothstep(900., 1500., metres);
    vec3 mist = mix(vec3(.30, .27, .54), vec3(.52, .32, .52), smoothstep(-.35, .35, az * uSqueeze));
    c = mix(c, mist, .72 * land * hill * (low + high) * smoothstep(.30, .66, puffs));
    // on every beat a band of blue light climbs from the shore to the peaks
    float rise = uBeat.x * 270. + 10., edge = (y + 22. * noise(vec2(x * .02, 4.)) - rise) / (9. + 26. * uBeat.x);
    float glow = uBeat.y * pow(1. - uBeat.x, 1.3) * exp(-edge * edge) * land * hill;
    c += vec3(.86, .40, .92) * glow * (.20 + 2.4 * dot(c, vec3(.33)));
    c *= 1. + .10 * uPulse * land * hill;
    // the trees behind the beach are in blossom
    float crown = land * step(metres, 262.) * smoothstep(.006, .020, el), tuft = fbm(vec2(az * uSqueeze * 120., el * 150.), 4);
    vec3 blossom = mix(vec3(.26, .10, .30), vec3(1., .56, .76), smoothstep(.30, .62, tuft + 4. * (el - .030)));
    c = mix(c, blossom, .90 * crown);
  }
  // the moon: a soft ring of light, and its dark seas
  c += vec3(.86, .60, .92) * (.34 + .16 * uBright) * exp(-r * r / .0052) * mix(.25, 1., open) + vec3(.42, .22, .48) * (.26 + .14 * uBright) * exp(-r * r / .075);
  if (r < .040) {
    vec2 m = s / .036;
    float seas = smoothstep(.40, .66, fbm(m * 1.7 + 4.2, 4)), craters = fbm(m * 6. + 9., 3);
    vec3 moon = mix(vec3(1.08, 1.02, 1.02), vec3(.84, .70, .84), .85 * seas) * (.90 + .20 * craters) * (1. - .20 * dot(m, m));
    c = mix(c, moon * 1.10, open * smoothstep(.036 + px, .036 - px, r));
  }
  c = finish(dream(c), uBright);
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}
`;

export async function createSky(small: boolean) {
  const image = await new THREE.ImageBitmapLoader()
    .setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(small ? { resizeWidth: 2048, resizeHeight: 768, resizeQuality: 'high' } : {}) })
    .loadAsync('./panorama.webp');
  const picture = new THREE.Texture(image);
  Object.assign(picture, { flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, needsUpdate: true });
  const corners = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const uniforms = { uPano: { value: picture }, uSqueeze: { value: 1 }, uBright: { value: 0 }, uTime: { value: 0 }, uPulse: { value: 0 }, uStar: { value: 0 }, uBeat: { value: new THREE.Vector2() }, uCorner: { value: corners } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: DRAW, uniforms, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh, texture: picture as THREE.Texture,
    /** from the camera to the corners of the picture */
    corners,
    /** `beat` is the part of the current beat that has passed; `seconds` moves the weather, at its own pace. */
    update(camera: THREE.PerspectiveCamera, squeeze: number, bright: number, pulse: number, beat: number, push: number, star: number, seconds: number) {
      corners.forEach((c, i) => c.set(i % 2 ? 1 : -1, i < 2 ? -1 : 1, 0.5).unproject(camera).sub(camera.position));
      uniforms.uSqueeze.value = squeeze;
      uniforms.uBright.value = bright;
      uniforms.uPulse.value = pulse;
      uniforms.uStar.value = star;
      uniforms.uBeat.value.set(beat, push);
      uniforms.uTime.value = seconds;
    },
    dispose() { picture.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}
