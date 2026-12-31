/** The music bar: connects the page's controls to the player. */
import { searchSongs, type Song } from './audius';
import { checkLink } from './link';
import { canListen, listenToTab } from './listen';
import type { Player } from './player';
import type { Quality } from './quality';
import { LOOP_BEATS, SNAPS } from './timeline';

const HELP = 'Search for a song, paste a link straight to an audio file, or choose a file.';
const INVALID = "That doesn't look like a link. Paste the full address, starting with https://";
const INSECURE = 'This site can only play https links. Try the same link with https:// or choose a file.';
const LOAD_ERROR = "That link didn't play. It may not be an audio file, or the site may not allow it.";
const FILE_ERROR = "That file didn't play. Your browser may not support its format.";
const SONG_ERROR = "That song didn't play. Try another one.";
const SEARCHING = 'Searching Audius…';
const SEARCH_ERROR = "Audius didn't answer. Try again in a moment.";
const REFUSED = {
  cancelled: 'No tab was shared. Pick one, and allow its sound.',
  'no-sound': 'That was shared without sound. Try again, pick a browser tab, and turn on sharing its audio.',
  failed: "This browser couldn't listen to the tab.",
};
const TAB = 'Another tab';
const TEMPO = {
  none: HELP,
  finding: 'Listening for the beat…',
  found: 'Found the beat. If the scene seems off, use Tap tempo.',
  tapped: 'Following your taps. Keep tapping to adjust.',
  blocked: "Playing. This site doesn't let us find the beat, so tap along with Tap tempo.",
  unclear: "We couldn't find a steady beat. Tap along with Tap tempo.",
  live: 'Following the other tab. If the scene seems off, use Tap tempo.',
  silent: "We can't hear anything from that tab. Play some music there.",
};
/** is this meant as an address, and not as words to search for? */
const isAddress = (text: string) => /^[a-z][a-z\d+.-]*:\/\//i.test(text) || /^\S+\.\S+\/\S*$/.test(text);
const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const REST_AFTER = 4000;

export interface Ui {
  /** shows where the loop is */
  beat(position: number): void;
  /** height in CSS pixels that the bar covers at the bottom; 0 while it is faded */
  covered(): number;
}

export function createUi(root: HTMLElement, player: Player, onQuality: (q: Quality | 'auto') => void): Ui {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const bar = get('music'), play = get<HTMLButtonElement>('play'), more = get<HTMLButtonElement>('more');
  const link = get<HTMLInputElement>('link'), file = get<HTMLInputElement>('file'), tap = get<HTMLButtonElement>('tap');
  const start = get<HTMLInputElement>('start'), volume = get<HTMLInputElement>('volume'), message = get('message'), strip = get('beats');
  const go = get<HTMLButtonElement>('go'), listen = get<HTMLButtonElement>('listen'), results = get('results'), songs = get('songs');
  let problem = '', note = '', origin: 'link' | 'file' | 'audius' = 'link';
  let search: AbortController | null = null, asking = false;

  const bars = Array.from({ length: LOOP_BEATS }, (_, i) => {
    const e = document.createElement('i');
    if (SNAPS.includes(i)) e.className = 'snap';
    strip.append(e);
    return e;
  });

  // names come from strangers' links and files, so everything goes in as plain text
  const put = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
  function show() {
    const s = player.state, running = s.name === null ? s.moving : s.playing;
    play.classList.toggle('on', running);
    play.setAttribute('aria-label', running ? 'Pause' : 'Play');
    put(get('song'), s.name ?? 'No music yet');
    put(get('bpm'), `${Math.round(s.tempo.bpm)} BPM`);
    tap.disabled = s.name === null;
    put(listen, s.live ? 'Stop listening' : 'Listen to a tab');
    start.disabled = volume.disabled = s.live;              // the other tab has its own
    const wrong = problem || (!note && s.loadError ? { link: LOAD_ERROR, file: FILE_ERROR, audius: SONG_ERROR }[origin] : '');
    put(message, wrong || note || TEMPO[s.tempoState]);
    message.classList.toggle('problem', wrong !== '');
    start.max = String(Number.isFinite(s.duration) ? Math.max(1, Math.floor(s.duration) - 1) : 240);
    start.value = String(Math.round(s.start));
    put(get('start-text'), minutes(s.start));
    volume.value = String(Math.round(s.volume * 100));
    put(get('volume-text'), volume.value);
    wake();
  }

  // the bar rests while someone watches
  let timer = 0;
  function wake() {
    root.classList.remove('resting');
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (player.state.playing && document.activeElement !== link && results.hidden) root.classList.add('resting');
    }, REST_AFTER);
  }
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'focusin', 'input']) window.addEventListener(e, wake, { passive: true });

  function open(on: boolean) {
    bar.classList.toggle('closed', !on);
    more.setAttribute('aria-expanded', String(on));
    put(more, on ? 'Hide' : 'Music');
  }
  more.addEventListener('click', () => open(bar.classList.contains('closed')));

  function say(what: { problem?: string; note?: string } = {}) {
    problem = what.problem ?? '';
    note = what.note ?? '';
    show();
  }
  function endSearch() {
    search?.abort();
    search = null;
    results.hidden = true;
    songs.replaceChildren();
  }

  function add(source: { url: string; name: string } | File, from: typeof origin) {
    endSearch();
    problem = note = '';
    origin = from;
    link.value = '';
    put(go, 'Search');
    link.blur();
    void player.load(source);
    void player.toggle();            // right away: browsers only allow sound during a click or key press
  }
  get('add').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = link.value.trim();
    if (!text) return link.focus();
    if (!isAddress(text)) return void find(text);
    const check = checkLink(text);
    if (check.ok) add(check, 'link');
    else say({ problem: check.reason === 'insecure' ? INSECURE : INVALID });
  });
  link.addEventListener('input', () => {
    put(go, isAddress(link.value.trim()) ? 'Add' : 'Search');
    if (problem) say();
  });

  async function find(words: string) {
    endSearch();
    const job = (search = new AbortController());
    say({ note: SEARCHING });
    let found: Song[];
    try {
      found = await searchSongs(words, job.signal);
    } catch {
      if (search === job) say({ problem: SEARCH_ERROR });
      return;
    }
    if (search !== job) return;                              // another search or song came first
    songs.replaceChildren(...found.map((song) => {
      const item = document.createElement('li'), button = document.createElement('button');
      button.type = 'button';
      for (const [kind, text] of [['title', song.title], ['by', song.artist], ['long', minutes(song.seconds)]]) {
        const part = document.createElement('span');
        part.className = kind;
        part.textContent = text;
        button.append(part);
      }
      button.addEventListener('click', () => {
        add({ url: song.url, name: song.artist ? `${song.title}, ${song.artist}` : song.title }, 'audius');
        play.focus({ preventScroll: true });                 // the list with the focus is gone
      });
      item.append(button);
      return item;
    }));
    results.hidden = found.length === 0;
    say({ note: found.length ? `${found.length === 1 ? 'One song' : `${found.length} songs`} found. Pick one to play it.` : `No songs found for “${words}”. Try other words.` });
  }
  get('close').addEventListener('click', () => { endSearch(); say(); link.focus(); });

  listen.hidden = !canListen();
  listen.addEventListener('click', async () => {
    if (player.state.live) return player.stopListening();
    if (asking) return;
    asking = true;
    const live = await listenToTab(TAB, (h) => player.heard(h), () => player.stopListening());
    asking = false;
    if (typeof live === 'string') return say({ problem: REFUSED[live] });
    endSearch();
    problem = note = '';
    player.listen(live);
  });
  file.addEventListener('change', () => {
    const chosen = file.files?.[0];
    file.value = '';                 // so the same file can be chosen again
    if (chosen) add(chosen, 'file');
  });
  play.addEventListener('click', () => void player.toggle());
  tap.addEventListener('click', () => player.tap());
  start.addEventListener('input', () => player.setStart(Number(start.value)));
  volume.addEventListener('input', () => player.setVolume(Number(volume.value) / 100));
  get<HTMLSelectElement>('quality').addEventListener('change', (e) => onQuality((e.target as HTMLSelectElement).value as Quality | 'auto'));

  open(window.innerHeight >= 520);
  player.onChange = show;
  show();

  let last = -1;
  return {
    beat(position) {
      const now = Math.floor(((position % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS);
      if (now === last) return;
      last = now;
      strip.dataset.beat = String(now);
      bars.forEach((e, i) => { e.classList.toggle('past', i < now); e.classList.toggle('now', i === now); });
    },
    covered: () => (root.classList.contains('resting') ? 0 : window.innerHeight - bar.getBoundingClientRect().top),
  };
}
