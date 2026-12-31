/** Finds songs on Audius, a free music service that lets other sites play its songs. */
export interface Song {
  title: string;
  artist: string;
  seconds: number;
  url: string;
}

const API = 'https://api.audius.co/v1/tracks';
const APP = 'Dreams wait';             // Audius asks apps to say who they are
/** the service stalls now and then, and a second try often gets through */
const WAITS = [8_000, 12_000];
const SHOWN = 6;
/** longer ones are mostly mixes: heavy to load, and their beat changes */
const MIN_SECONDS = 30, MAX_SECONDS = 15 * 60;

interface Track {
  id: string; title: string; duration: number; user?: { name?: string }; access?: { stream?: boolean };
  is_streamable?: boolean; is_stream_gated?: boolean; is_unlisted?: boolean; is_delete?: boolean;
}

const playable = (t: Track) => /^\w+$/.test(t.id) && t.is_streamable !== false && !t.is_stream_gated && !t.is_unlisted && !t.is_delete
  && t.access?.stream !== false && t.duration >= MIN_SECONDS && t.duration <= MAX_SECONDS;

export async function searchSongs(words: string, signal: AbortSignal): Promise<Song[]> {
  for (const [i, wait] of WAITS.entries()) {
    try {
      return await ask(words, signal, wait);
    } catch (e) {
      if (signal.aborted || i === WAITS.length - 1) throw e;
    }
  }
  return [];
}

async function ask(words: string, signal: AbortSignal, wait: number): Promise<Song[]> {
  const stop = new AbortController(), quit = () => stop.abort();
  const timer = setTimeout(quit, wait);
  signal.addEventListener('abort', quit);
  try {
    const query = new URLSearchParams({ query: words, limit: '30', app_name: APP });
    const answer = await fetch(`${API}/search?${query}`, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!answer.ok) throw new Error(`Audius answered ${answer.status}`);
    const { data } = (await answer.json()) as { data: Track[] };
    if (!Array.isArray(data)) throw new Error('Audius sent something unexpected');
    return data.filter(playable).slice(0, SHOWN)
      .map((t) => ({ title: String(t.title), artist: String(t.user?.name ?? ''), seconds: t.duration, url: `${API}/${t.id}/stream` }));
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', quit);
  }
}
