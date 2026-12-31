# Dreams wait

A camouflage pistol breaks up into blue butterflies over a moonlit beach and comes back together, one move per
beat of your music. Night flowers open as the parts click in, and the lights of a far city swell with the beat.
A seamless 18-beat loop in the browser, built with Three.js. There is also a small desktop window for it.

<img src="public/still.jpg" width="640" alt="A camouflage pistol over a moonlit beach with blue butterflies, night flowers, mountains and a far city">

The pistol is a fictional shape made of five display parts. It is not a model of a real one.

## Music

There are four ways to add music:

- **Search:** type a song name to find it on [Audius](https://audius.co), a free music service. Your
  words go to Audius, and so does the request for the song. Songs over 15 minutes are left out.
- **Paste a link.** It must start with `https://` and lead straight to the audio, such as an `.mp3`.
- **Choose a file.** Files stay on your device.
- **Listen to a tab** (Chrome and Edge on a computer): play music in another tab, press the button,
  pick that tab and allow its audio. The scene follows its beat. The sound is not recorded or sent.

Good to know:

- YouTube and Spotify links do not work. Play them in another tab and use **Listen to a tab**; a site may
  still block its sound.
- The beat is found in about four songs out of five. If the scene seems off, use **Tap tempo**.
- Some sites do not let the page look at the sound. The song still plays; press **Tap tempo** in
  time with it and the scene follows your taps.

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
npm test                              # timing, tempo, links and player
npm run e2e                           # the real page, in installed Microsoft Edge
python -m unittest discover desktop
npm run paint                         # repaint public/panorama.webp after changing tools/paint-sky.ts
```

Add `?beat=8` to the address to hold the loop on one beat. Beats 0 to 18 are described in
`src/timeline.ts`.

## Credits

Built on Beach pistol, its daytime sister project. The idea of an object that lands, opens, dissolves and re-forms
in a seamless loop comes from [ice-flower](https://github.com/koinoxlovesentropy/ice-flower) (MIT); the code here is
new. Fonts: Saira and Saira Stencil One, under the SIL Open Font License (`public/fonts`).
