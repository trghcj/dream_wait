import { afterEach, expect, test, vi } from 'vitest';
import { searchSongs } from '../src/audius';

const track = (o: object = {}) => ({ id: 'YZv07', title: 'Lofi', duration: 200, is_streamable: true, is_stream_gated: false, is_unlisted: false, is_delete: false, user: { name: 'Bleu' }, ...o });
const answer = (data: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data }), { status })));
const go = (words = 'lofi') => searchSongs(words, new AbortController().signal);
afterEach(() => vi.unstubAllGlobals());

test('songs come with a name, an artist and an address to play', async () => {
  answer([track()]);
  expect(await go('rain & sun')).toEqual([{ title: 'Lofi', artist: 'Bleu', seconds: 200, url: 'https://api.audius.co/v1/tracks/YZv07/stream' }]);
  expect(new URL(vi.mocked(fetch).mock.calls[0][0] as string).searchParams.get('query')).toBe('rain & sun');
});
test('songs that cannot be played, and hour-long mixes, are left out', async () => {
  answer([track({ is_streamable: false }), track({ is_stream_gated: true }), track({ is_delete: true }), track({ is_unlisted: true }), track({ access: { stream: false } }), track({ duration: 3700 }), track({ duration: 5 }), track({ id: '../x' }), track({ title: 'ok' })]);
  expect((await go()).map((s) => s.title)).toEqual(['ok']);
});
test('six at most', async () => {
  answer(Array.from({ length: 30 }, () => track()));
  expect(await go()).toHaveLength(6);
});
test.each([['an error', null, 500], ['nonsense', 'what?', 200]])('%s from the service is an error, not an empty list', async (_, data, status) => {
  answer(data, status as number);
  await expect(go()).rejects.toThrow();
});
test('a search that stalls is asked once more, then given up', async () => {
  vi.useFakeTimers();
  try {
    const stall = vi.fn((_: string, o: RequestInit) => new Promise<Response>((_ok, no) => o.signal!.addEventListener('abort', () => no(new Error('stopped')))));
    vi.stubGlobal('fetch', stall);
    const lost = expect(go()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(20_100);
    await lost;
    expect(stall).toHaveBeenCalledTimes(2);
    stall.mockImplementationOnce(stall.getMockImplementation()!).mockImplementationOnce(async () => new Response(JSON.stringify({ data: [track()] })));
    const found = go();
    await vi.advanceTimersByTimeAsync(8_100);
    expect(await found).toHaveLength(1);
  } finally { vi.useRealTimers(); }
});
test('a search that was replaced is not asked again', async () => {
  const job = new AbortController(), ask = vi.fn((_: string, o: RequestInit) => new Promise<Response>((_ok, no) => o.signal!.addEventListener('abort', () => no(new Error('stopped')))));
  vi.stubGlobal('fetch', ask);
  const lost = expect(searchSongs('a', job.signal)).rejects.toThrow();
  job.abort();
  await lost;
  expect(ask).toHaveBeenCalledTimes(1);
});
