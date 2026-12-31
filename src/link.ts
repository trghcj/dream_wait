export type LinkCheck = { ok: true; url: string; name: string } | { ok: false; reason: 'invalid' | 'insecure' };

/** Is this something the browser may try to play? Whether it is really audio only shows when loading it. */
export function checkLink(text: string): LinkCheck {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (url.protocol === 'http:') return { ok: false, reason: 'insecure' };
  if (url.protocol !== 'https:') return { ok: false, reason: 'invalid' };
  const last = url.pathname.split('/').pop() || url.hostname;
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch { /* a stray % sign: show the name as it is */ }
  return { ok: true, url: url.href, name };
}
