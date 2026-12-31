# Dreams wait

A midnight garden by the sea, in 3D, in the browser. One of five futuristic weapons floats together piece by piece
under the moon, then breaks up into pastel butterflies. Flowers open as the parts click in, blossom petals fall, and
the lights of a far city swell with the beat. Hide the weapon, and the garden is yours to explore.

<img src="public/still.jpg" width="800" alt="A futuristic olive and black rifle over a moonlit beach with pastel butterflies, flowers, pines, mountains and a far city">

Built with [Three.js](https://threejs.org), TypeScript and Vite. It is a static page: no server, no accounts, and
nothing is loaded from other sites.

## Run it

Needs [Node](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Then open the address it prints. The page needs a browser with WebGL 2, which current versions of Chrome, Edge,
Firefox and Safari have. Without it, the page shows a still picture.

## The five weapons

Choose one in the glass menu: the old one turns to butterflies, and they become the pieces of the new one.

| | Name | Kind | How its pieces come together |
| --- | --- | --- | --- |
| <img src="public/weapons/warden.webp" width="130" alt=""> | Warden | Assault rifle | straight up and down |
| <img src="public/weapons/dusk.webp" width="130" alt=""> | Dusk | Pistol | on a spiral |
| <img src="public/weapons/meridian.webp" width="130" alt=""> | Meridian | Precision rifle | in line |
| <img src="public/weapons/wisp.webp" width="130" alt=""> | Wisp | Compact SMG | in orbit |
| <img src="public/weapons/anvil.webp" width="130" alt=""> | Anvil | Shotgun | lifted and set down |

They are fictional shapes made only to be looked at, not models of real ones.

## Explore the garden

**Hide weapon** clears the view and closes the menu. The camera stops where it is and follows your hand instead, while
the butterflies, flowers, waves, petals and stars go on moving.

| | Mouse | Touch | Keyboard | Button |
| --- | --- | --- | --- | --- |
| Look around | drag | drag with one finger | | |
| Zoom in | wheel up | spread two fingers | `+` | + |
| Zoom out | wheel down | pinch | `-` | − |
| Reset the view | | | `0` | ↺ |

**Show weapon** brings your chosen weapon back, piece by piece, and the camera glides back to its own way. Choosing
one in the menu does the same. **Hide menu** hides only the menu and keeps your choice.

If your device is set to reduce motion, the scene stands still and changes happen at once.

## The video

**Download video** saves one turn of the loop as an MP4: 16 seconds, Full HD, without sound. It is
[`public/dreams-wait.mp4`](public/dreams-wait.mp4), drawn picture by picture from the real scene. After changing the
scene, renew it with `npm run video`. For another weapon: `node tools/record.mjs wisp wisp.mp4`.

## Put it online

`npm run build` writes the finished page to `dist`, which any static host can serve. On Vercel, import the repository
and keep the Vite defaults: build command `npm run build`, output directory `dist`.

## Desktop window

The same page in a small window of its own. Needs Python as well as Node:

```
npm install
npm run build
pip install -r desktop/requirements.txt
python desktop/app.py
```

## Development

```
npm test                              # unit tests: timing, weapons, camera, zoom
npm run e2e                           # the real page, in installed Microsoft Edge
npm run e2e:all                       # also Firefox and WebKit; first: npx playwright install firefox webkit
python -m unittest discover desktop
npm run thumbs                        # renew the menu's pictures after changing a weapon
npm run video                         # renew the video for download, in installed Microsoft Edge
npm run paint                         # repaint public/panorama.webp after changing tools/paint-sky.ts
```

For pictures and checks, add `?beat=8` to the address to hold the loop on one beat (0 to 18), and `?weapon=wisp` to
start with that weapon.

| File | What it does |
| --- | --- |
| `src/timeline.ts` | the loop: 18 beats at 66 a minute, as pure functions of the beat |
| `src/scene/` | everything that is drawn: sky, sea, plants, butterflies, weapons |
| `src/scene/weapons/` | one file for each weapon |
| `src/change.ts` | changing from one weapon to another |
| `src/look.ts` | what is shown, the zoom, and whether the loop or the visitor moves the camera |
| `src/explore.ts` | mouse, touch, wheel and keys while exploring |
| `src/title.ts` | the title rising from behind the mountains |

The page has no music. The code that played songs and found their beat is still in `src` (`player.ts`, `tempo.ts`,
`audius.ts`, `listen.ts`) with its tests, but nothing on the page uses it to add a song.

## Credits

Built on Beach pistol, its daytime sister project. The idea of an object that lands, opens, dissolves and re-forms
in a seamless loop comes from [ice-flower](https://github.com/koinoxlovesentropy/ice-flower) (MIT); the code here is
new. Font: Saira, under the SIL Open Font License (`public/fonts`).
