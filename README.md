<div align="center">

# 🔓 پراکسی API تلگرام برای سرورهای ایران

سرور ایرانی شما نمی‌تواند به `api.telegram.org` وصل شود؟
با این پراکسی **در ۲ دقیقه** و **رایگان** ربات‌هایتان دوباره کار می‌کنند.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/soheylfarzanedev/TelegramByapss)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsoheylfarzanedev%2FTelegramByapss)

[English](./README.en.md) &nbsp;|&nbsp; **فارسی**

</div>

---

## چطور کار می‌کند؟

```
سرور شما (ایران)  ──►  پراکسی شما (Cloudflare / Vercel / Google)  ──►  api.telegram.org
                  ◄──                                           ◄──
```

به جای ارسال مستقیم درخواست به تلگرام، آن را به پراکسی خودتان می‌فرستید. پراکسی درخواست را بدون تغییر به تلگرام می‌رساند و جواب را برمی‌گرداند. **همه چیز با عوض کردن یک آدرس کار می‌کند**:

```diff
- https://api.telegram.org/bot<TOKEN>/sendMessage
+ https://<آدرس-پراکسی-شما>/bot<TOKEN>/sendMessage
```

## کدام روش را انتخاب کنم؟

| | Cloudflare Workers | Vercel | Google Apps Script |
|---|:-:|:-:|:-:|
| هزینه | رایگان | رایگان | رایگان |
| نیاز به کارت بانکی | خیر | خیر | خیر |
| آپلود و دانلود فایل (عکس، سند...) | ✅ | ✅ | ❌ |
| کد وضعیت واقعی HTTP | ✅ | ✅ | ❌ (همیشه ۲۰۰) |
| سرعت | عالی | خوب | کندتر |
| سختی نصب | خیلی آسان | خیلی آسان | آسان |

> اگر ربات شما فقط پیام متنی می‌فرستد، هر سه روش کافی است. اگر فایل می‌فرستید، Cloudflare یا Vercel را انتخاب کنید.
>
> **Long polling روی Vercel:** توابع Vercel باید در حدود ۲۵ ثانیه شروع به پاسخ کنند، برای همین پراکسی مقدار `timeout` در `getUpdates` را روی ۲۰ ثانیه محدود می‌کند. بهتر است ربات‌های Long polling روی Cloudflare باشند، یا از وب‌هوک استفاده کنید.

---

## 🟠 نصب روی Cloudflare Workers

### روش سریع (با دکمه)
1. روی دکمه **Deploy to Cloudflare** بالای صفحه بزنید و با حساب Cloudflare وارد شوید.
2. مراحل را تأیید کنید. آدرس ورکر شما شبیه `https://telegram-proxy.<نام‌شما>.workers.dev` است.

### روش دستی (کپی و چسباندن)
1. در [داشبورد Cloudflare](https://dash.cloudflare.com) به **Workers & Pages** بروید و **Create → Create Worker** را بزنید.
2. یک نام بدهید و **Deploy** را بزنید.
3. **Edit code** را بزنید، کل محتوای فایل [`worker.js`](./worker.js) را جایگزین کد قبلی کنید و **Deploy** را بزنید.

## ▲ نصب روی Vercel

1. روی دکمه **Deploy with Vercel** بالای صفحه بزنید و با حساب GitHub وارد شوید.
2. **Deploy** را بزنید. بعد از چند ثانیه آدرس `https://<پروژه>.vercel.app` ساخته می‌شود.

## 🔵 نصب روی Google Apps Script

1. به [script.google.com](https://script.google.com) بروید و **New project** را بزنید.
2. کل کد را پاک کنید و محتوای فایل [`apps-script/Code.gs`](./apps-script/Code.gs) را بچسبانید.
3. **Deploy → New deployment** را بزنید، نوع را **Web app** بگذارید و این دو گزینه را انتخاب کنید:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. **Deploy** را بزنید و دسترسی‌ها را تأیید کنید. آدرسی که می‌دهد (`.../exec`) آدرس پراکسی شماست.

> نکته: بعد از هر تغییر در کد، باید **Manage deployments → Edit → New version** بزنید تا اعمال شود.
> اگر آدرس‌های دارای مسیر بعد از `/exec` در حساب شما کار نکرد، از حالت جایگزین استفاده کنید: `https://script.google.com/macros/s/<ID>/exec?path=/bot<TOKEN>/getMe`

---

## استفاده

آدرس پراکسی را به جای `https://api.telegram.org` بگذارید. برای تست:

```bash
curl "https://<آدرس-پراکسی-شما>/bot<TOKEN>/getMe"
```

اگر `{"ok":true,...}` دیدید، آماده‌اید. باز کردن خود آدرس پراکسی در مرورگر هم پیام «Telegram proxy is running» را نشان می‌دهد.

### کتابخانه‌ها

```python
# python-telegram-bot
from telegram.ext import ApplicationBuilder
app = (ApplicationBuilder().token(TOKEN)
       .base_url("https://PROXY/bot").base_file_url("https://PROXY/file/bot").build())
```

```js
// Telegraf
const bot = new Telegraf(TOKEN, { telegram: { apiRoot: 'https://PROXY' } });

// node-telegram-bot-api
const bot = new TelegramBot(TOKEN, { baseApiUrl: 'https://PROXY' });
```

```php
// لاراول: هر درخواست HTTP مستقیم
Http::post("https://PROXY/bot{$token}/sendMessage", ['chat_id' => $chatId, 'text' => 'سلام']);
```

> `setWebhook` و `getUpdates` هم از طریق پراکسی مثل همیشه کار می‌کنند.

---

## 🔐 امنیت: کلید دسترسی (ACCESS_KEY)

بدون کلید، هر کسی که آدرس پراکسی شما را بداند می‌تواند از آن استفاده کند و سهمیهٔ رایگان شما را مصرف کند. با تنظیم یک کلید، فقط آدرس‌هایی که کلید را دارند کار می‌کنند:

```
https://<آدرس-پراکسی-شما>/<ACCESS_KEY>/bot<TOKEN>/sendMessage
```

| پلتفرم | کجا تنظیم کنم؟ |
|---|---|
| Cloudflare | Worker → **Settings → Variables and Secrets** → متغیر `ACCESS_KEY` |
| Vercel | Project → **Settings → Environment Variables** → `ACCESS_KEY` (و بعد Redeploy) |
| Google Apps Script | Project Settings → **Script properties** → `ACCESS_KEY` |

یک مقدار طولانی و تصادفی بگذارید (مثلاً ۲۰ حرف و عدد). فقط حروف انگلیسی، عدد و `- . _ ~` مجاز است. چون کلید جزو آدرس است، با همهٔ کتابخانه‌ها فقط با عوض کردن آدرس پایه کار می‌کند.

> روی Google Apps Script حتماً کلید بگذارید: هر کسی آدرس را پیدا کند می‌تواند سهمیهٔ روزانهٔ `UrlFetch` شما را مصرف کند.

### نکات امنیتی
- توکن ربات شما از داخل پراکسی عبور می‌کند. **پراکسی را خودتان بسازید** و از پراکسی عمومی دیگران برای ربات واقعی استفاده نکنید.
- پراکسی فقط `Content-Type`، `Accept` و `User-Agent` را به تلگرام می‌فرستد. کوکی و IP سرور شما ارسال نمی‌شود.
- فقط روش‌های `GET` و `POST` پذیرفته می‌شوند و ریدایرکت‌ها دنبال نمی‌شوند.
- متغیر اختیاری `UPSTREAM_HOST` میزبان مقصد را عوض می‌کند (پیش‌فرض `api.telegram.org`). مقدار آن فقط یک نام میزبان ساده می‌تواند باشد.

---

## 📱 پراکسی برای خود اپ تلگرام (نه ربات)

همهٔ موارد بالا برای **ربات‌ها و سرورها** است. اگر می‌خواهید خود اپ تلگرام روی گوشی یا کامپیوتر وصل شود، به پراکسی MTProto روی یک سرور (VPS) خارج از ایران نیاز دارید، چون Cloudflare و Vercel و Google Apps Script فقط HTTP می‌پذیرند. نصب با یک دستور و راهنمای کامل در [`mtproto/`](./mtproto/README.md) است.

## توسعه و تست

```bash
npm test      # بدون نیاز به نصب هیچ پکیجی (Node 20 یا بالاتر)
```

| فایل | کار |
|---|---|
| [`worker.js`](./worker.js) | هستهٔ پراکسی (Cloudflare Worker و منطق مشترک) |
| [`api/proxy.js`](./api/proxy.js) و [`vercel.json`](./vercel.json) | نسخهٔ Vercel (Edge Function) |
| [`apps-script/Code.gs`](./apps-script/Code.gs) | نسخهٔ Google Apps Script |
| [`wrangler.toml`](./wrangler.toml) | تنظیمات Cloudflare (برای دکمهٔ Deploy و Wrangler) |

## ورکر عمومی (فقط برای تست)

```url
https://public-telegram-bypass.solyfarzane9040.workers.dev/
```

این ورکر برای امتحان سریع است. چون توکن ربات از آن عبور می‌کند، برای ربات واقعی پراکسی خودتان را بسازید.

## 🚀 درباره من

من سهیل هستم و عاشق برنامه‌نویسی با PHP و لاراول، و همیشه سعی می‌کنم تجربیاتم را با شما به اشتراک بگذارم.

اگر این پروژه به کارتان آمد، یک ⭐ بدهید.
