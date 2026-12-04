// Vercel Edge Function. vercel.json sends every path here as ?__tgproxy_path=...
import { handle } from '../worker.js';

export const config = { runtime: 'edge' };

const PATH_PARAM = '__tgproxy_path';
// Vercel Edge Functions must start answering within ~25 s, so long polling
// (getUpdates?timeout=50) would fail with a 504. Telegram's timeout is capped here.
const MAX_LONG_POLL_SECONDS = 20;

export default function handler(request) {
  const url = new URL(request.url);
  const parts = url.search.slice(1).split('&').filter(Boolean);
  const index = parts.findIndex((part) => part.startsWith(`${PATH_PARAM}=`));

  if (index !== -1) {
    // Work on the raw query string: the path is decoded exactly once, and every
    // other parameter is forwarded byte for byte.
    const raw = parts.splice(index, 1)[0].slice(PATH_PARAM.length + 1);
    let path = raw;
    try {
      path = decodeURIComponent(raw);
    } catch {
      // keep the raw value
    }
    url.pathname = `/${path}`;
    const query = path.endsWith('/getUpdates') ? parts.map(capTimeout) : parts;
    url.search = query.length ? `?${query.join('&')}` : '';
    request = new Request(url, request);
  }
  return handle(request, process.env);
}

function capTimeout(part) {
  if (!part.startsWith('timeout=')) return part;
  const seconds = Number(part.slice('timeout='.length));
  return seconds > MAX_LONG_POLL_SECONDS ? `timeout=${MAX_LONG_POLL_SECONDS}` : part;
}
