# Dreams wait

A midnight garden by the sea. A futuristic weapon floats together piece by piece
under the moon, then breaks up into pastel butterflies, one move per beat at a steady 66 beats a minute. Flowers open as the parts click in, blossom
petals fall, and the lights of a far city swell with the beat.
A seamless 18-beat loop in the browser, built with Three.js. There is also a small desktop window for it.

<img src="public/still.jpg" width="640" alt="A futuristic olive and black rifle over a moonlit beach with pastel butterflies, flowers, pines, mountains and a far city">

The title rises from behind the mountains when the page opens.

## The five weapons

Choose one in the glass menu: the old one turns to butterflies, and they become the pieces of the new one.

| Name | Kind | How its pieces come home |
| --- | --- | --- |
| Warden | Assault rifle | straight up and down |
| Dusk | Pistol | on a spiral |
| Meridian | Precision rifle | in line |
| Wisp | Compact SMG | in orbit |
| Anvil | Shotgun | lifted and set down |

They are fictional shapes made only to be looked at, not models of real ones. Each is one file in
`src/scene/weapons`. After changing a shape, run `npm run thumbs` to renew its picture in the menu.

## Just the view

The small glass buttons at the edge hide the weapon, or only its menu. Without the weapon the garden goes on as before,
but the camera stands still and is yours:

| | Button | Keyboard | Mouse | Touch |
| --- | --- | --- | --- | --- |
| Look around | | | drag | drag with one finger |
| Closer | + | `+` | wheel up | spread two fingers |
| Further away | − | `-` | wheel down | pinch |
| Back to where it stood | ↺ | `0` | | |

"Show weapon" brings the chosen one back, piece by piece, and the camera glides back to its own way. Choosing one in the menu does too.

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
npm run thumbs                        # renew the menu's pictures, public/weapons
npm run paint                         # repaint public/panorama.webp after changing tools/paint-sky.ts
```

Add `?beat=8` to the address to hold the loop on one beat, and `?weapon=wisp` to start with that weapon. Beats 0 to 18 are described in
`src/timeline.ts`.

## Credits

Built on Beach pistol, its daytime sister project. The idea of an object that lands, opens, dissolves and re-forms
in a seamless loop comes from [ice-flower](https://github.com/koinoxlovesentropy/ice-flower) (MIT); the code here is
new. Font: Saira, under the SIL Open Font License (`public/fonts`).
