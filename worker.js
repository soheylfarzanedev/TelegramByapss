// Telegram Bot API proxy: one file, no dependencies.
// Runs as a Cloudflare Worker (copy-paste or one-click deploy) and as a Vercel
// Edge Function (see api/proxy.js). Your server calls this proxy instead of
// api.telegram.org, and the proxy forwards the request.
//
// Optional settings (environment variables):
//   ACCESS_KEY    Secret first path segment (letters, digits, - . _ ~). When set, only requests to
//                 https://your-proxy/<ACCESS_KEY>/bot<TOKEN>/getMe work.
//   UPSTREAM_HOST Host to forward to. Default: api.telegram.org

const DEFAULT_UPSTREAM = 'api.telegram.org';
const ALLOWED_METHODS = new Set(['GET', 'POST', 'HEAD']);
// Only these request headers are forwarded, so cookies and the client's IP
// (x-forwarded-for, cf-connecting-ip...) never reach Telegram.
const FORWARDED_REQUEST_HEADERS = ['content-type', 'accept', 'user-agent'];
const DROPPED_RESPONSE_HEADERS = ['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive'];

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

// Errors use the same shape as the Telegram Bot API, so bot libraries can parse them.
function telegramError(status, description) {
  return json({ ok: false, error_code: status, description }, status);
}

export async function handle(request, env = {}) {
  const url = new URL(request.url);
  let path = url.pathname;

  const accessKey = env.ACCESS_KEY ? String(env.ACCESS_KEY) : '';
  if (accessKey) {
    // The key is compared with the percent-encoded URL path, so it must not need encoding.
    if (!/^[A-Za-z0-9._~-]+$/.test(accessKey) || /^\.+$/.test(accessKey)) {
      return telegramError(500, 'Invalid ACCESS_KEY: use only letters, digits, - . _ ~');
    }
    const prefix = `/${accessKey}`;
    if (path !== prefix && !path.startsWith(`${prefix}/`)) {
      return telegramError(404, 'Not Found');
    }
    path = path.slice(prefix.length) || '/';
  }

  if (!ALLOWED_METHODS.has(request.method)) {
    return telegramError(405, 'Method Not Allowed');
  }

  if (path === '/') {
    return json({
      ok: true,
      description: 'Telegram proxy is running. Use this address instead of https://api.telegram.org',
    });
  }

  const upstream = env.UPSTREAM_HOST ? String(env.UPSTREAM_HOST) : DEFAULT_UPSTREAM;
  if (!/^[a-z0-9.-]+$/i.test(upstream)) {
    return telegramError(500, 'Invalid UPSTREAM_HOST');
  }

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const init = { method: request.method, headers, redirect: 'manual' };
  if (request.method === 'POST') {
    init.body = request.body;
    init.duplex = 'half';
  }

  let response;
  try {
    response = await fetch(`https://${upstream}${path}${url.search}`, init);
  } catch {
    return telegramError(502, 'Bad Gateway: could not reach Telegram');
  }

  const responseHeaders = new Headers(response.headers);
  for (const name of DROPPED_RESPONSE_HEADERS) responseHeaders.delete(name);
  return new Response(request.method === 'HEAD' ? null : response.body, {
    status: response.status,
    headers: responseHeaders,
  });
}

export default {
  fetch: (request, env) => handle(request, env),
};
