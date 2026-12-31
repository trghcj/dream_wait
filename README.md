# Dreams wait

A midnight garden by the sea. A pistol in lilac camouflage breaks up into pastel butterflies under the moon and
comes back together, one move per beat at a steady 66 beats a minute. Flowers open as the parts click in, blossom
petals fall, and the lights of a far city swell with the beat.
A seamless 18-beat loop in the browser, built with Three.js. There is also a small desktop window for it.

<img src="public/still.jpg" width="640" alt="A pistol in lilac camouflage over a moonlit beach with pastel butterflies, flowers, blossom trees, mountains and a far city">

The pistol is a fictional shape made of five display parts. It is not a model of a real one.

## Music

The page has no music controls: the scene fills the whole window. The code that plays songs and finds their beat
is still in `src` (`player.ts`, `tempo.ts`, `audius.ts`, `listen.ts`), with its tests, but nothing on the page
uses it to add a song. The old music bar is in the git history as `src/ui.ts`.

## Run it

Needs Node 22.12 or newer.

```
npm install
npm run dev
```

## Desktop window

```
npm install
npm run build
pip install -r desktop/requirements.txt
python desktop/app.py
```

## Development

```
npm test                              # timing, view, tempo and player
npm run e2e                           # the real page, in installed Microsoft Edge
python -m unittest discover desktop
npm run paint                         # repaint public/panorama.webp after changing tools/paint-sky.ts
```

Add `?beat=8` to the address to hold the loop on one beat. Beats 0 to 18 are described in
`src/timeline.ts`.

## Credits

Built on Beach pistol, its daytime sister project. The idea of an object that lands, opens, dissolves and re-forms
in a seamless loop comes from [ice-flower](https://github.com/koinoxlovesentropy/ice-flower) (MIT); the code here is
new. Font: Saira, under the SIL Open Font License (`public/fonts`).
