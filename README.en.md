<div align="center">

# 🔓 Telegram Bot API proxy

For servers where `api.telegram.org` is blocked (for example in Iran).
Deploy your own proxy in two minutes, for free, on Cloudflare, Vercel or Google Apps Script.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/soheylfarzanedev/TelegramByapss)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsoheylfarzanedev%2FTelegramByapss)

**English** &nbsp;|&nbsp; [فارسی](./README.md)

</div>

---

## How it works

```
your server  ──►  your proxy (Cloudflare / Vercel / Google)  ──►  api.telegram.org
             ◄──                                          ◄──
```

Send your Bot API requests to your proxy instead of Telegram. The proxy forwards them unchanged and returns the answer. You only change the base URL:

```diff
- https://api.telegram.org/bot<TOKEN>/sendMessage
+ https://<your-proxy>/bot<TOKEN>/sendMessage
```

## Pick a platform

| | Cloudflare Workers | Vercel | Google Apps Script |
|---|:-:|:-:|:-:|
| Cost | free | free | free |
| Credit card needed | no | no | no |
| File uploads and downloads | ✅ | ✅ | ❌ |
| Real HTTP status codes | ✅ | ✅ | ❌ (always 200, check `ok`) |
| Speed | excellent | good | slower |
| Long polling (`getUpdates`) | ✅ | `timeout` capped at 20 s | ✅ |

## Deploy

**Cloudflare.** Click *Deploy to Cloudflare*, or create a Worker in the dashboard and paste [`worker.js`](./worker.js) into *Edit code*.

**Vercel.** Click *Deploy with Vercel* and press *Deploy*. Your proxy is `https://<project>.vercel.app`.

**Google Apps Script.** Create a project at [script.google.com](https://script.google.com), paste [`apps-script/Code.gs`](./apps-script/Code.gs), then *Deploy → New deployment → Web app* with *Execute as: Me* and *Who has access: Anyone*. The `.../exec` URL is your proxy. If paths after `/exec` don't work for you, use `.../exec?path=/bot<TOKEN>/getMe`.

## Use it

```bash
curl "https://<your-proxy>/bot<TOKEN>/getMe"
```

```python
# python-telegram-bot
app = (ApplicationBuilder().token(TOKEN)
       .base_url("https://PROXY/bot").base_file_url("https://PROXY/file/bot").build())
```

```js
// Telegraf
new Telegraf(TOKEN, { telegram: { apiRoot: 'https://PROXY' } });
// node-telegram-bot-api
new TelegramBot(TOKEN, { baseApiUrl: 'https://PROXY' });
```

## Security

Without a key, anyone who knows your proxy address can use it and burn your free quota. Set `ACCESS_KEY` to a long random value (letters, digits and `- . _ ~` only) and add it as the first path segment:

```
https://<your-proxy>/<ACCESS_KEY>/bot<TOKEN>/sendMessage
```

Set it as an environment variable on Cloudflare and Vercel, or as a *Script property* on Apps Script. Always set it on Apps Script: anyone who finds the URL could otherwise use up your daily `UrlFetch` quota.

- Your bot token passes through the proxy, so **deploy your own**.
- Only `Content-Type`, `Accept` and `User-Agent` are forwarded: no cookies, no client IP.
- Only `GET` and `POST` are accepted, and redirects are not followed.
- `UPSTREAM_HOST` (optional, default `api.telegram.org`) changes the target host.

## Proxy for the Telegram app itself (not bots)

Everything above is for **bots and servers**. To connect the Telegram *app*, you need an MTProto proxy on a VPS outside Iran, because Cloudflare, Vercel and Apps Script only accept HTTP. One-command setup and docs (in Persian) are in [`mtproto/`](./mtproto/README.md): `sudo ./install.sh` prints a ready `tg://proxy` link.

## Development

```bash
npm test   # no dependencies, Node 20+
```

License: [Unlicense](./LICENSE).
