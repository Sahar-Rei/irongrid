# IRONGRID — cyberpunk landing page with a Telegram lead form

Gunmetal / alert-red "tactical HUD" landing page. HTML + Tailwind (CDN) + vanilla JS. The **Transmission** form sends each lead to your Telegram bot as a formatted, timestamped message with a reference ID (`TX-9F3A1C`).

```
irongrid/
├─ public/                  ← the website (static)
│  ├─ index.html
│  ├─ css/styles.css        ← chamfer/frame system, glitch keyframes, scanlines
│  └─ js/
│     ├─ config.js          ← ✏️ BOT_TOKEN / CHAT_ID (test mode) or switch to proxy mode
│     └─ main.js            ← reveal, scroll glitch, terminal, counters, form → Telegram
├─ lib/telegram.js          ← server-side validation + sendMessage (shared)
├─ server.js                ← Express backend (serves site + POST /api/lead)
├─ api/lead.js              ← Vercel serverless version of /api/lead
├─ .env.example · vercel.json · package.json
```

## ⚠️ Security warning

Everything in `public/js/config.js` is **public**. A `BOT_TOKEN` placed there can be copied from DevTools and abused (spam, reading the bot's updates).

- `SUBMIT_MODE: 'direct'` → local testing with a throw-away bot only.
- `SUBMIT_MODE: 'proxy'` → production. Token stays in server env vars; the browser only calls `/api/lead`.
- Leaked token? In @BotFather: `/revoke` → choose the bot → update your config.

## Step 1 — Create the bot (@BotFather)

1. In Telegram open **@BotFather** → **Start**.
2. Send `/newbot`, enter a name (e.g. `IRONGRID Leads`), then a username ending in `bot` (e.g. `irongrid_leads_bot`).
3. Copy the token it gives you (`123456789:AAE-xxxxxxxx…`). That's your **BOT_TOKEN**.

## Step 2 — Get your CHAT_ID

- **Personal chat:** open your bot, press **Start**, then visit `https://api.telegram.org/bot<TOKEN>/getUpdates`. Copy `"chat":{"id":123456789}`. (Empty `result`? Send the bot another message and refresh.)
- **Group:** add the bot, send a message in the group, open `getUpdates`. The id is negative (`-4012345678`, supergroups `-100…`).
- **Channel:** make the bot a channel **admin**; use `@channelusername` or the numeric `-100…` id.

Test it before touching the site:

```bash
curl -s "https://api.telegram.org/bot<TOKEN>/sendMessage" -d chat_id=<CHAT_ID> -d text="IRONGRID link test"
```

## Step 3A — Run now (test mode)

1. Edit `public/js/config.js`: put your real `BOT_TOKEN` and `CHAT_ID`.
2. Serve the folder: `cd public && python3 -m http.server 5173` (or `npx serve .`).
3. Open http://localhost:5173 → fill the form → **Transmit**. Expect the `TRANSMITTING...` state, then the **TRANSMISSION RECEIVED** dialog with a `REF`, and the message in Telegram.

## Step 3B — Secure mode with Express (production)

```bash
npm install
cp .env.example .env     # set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID
```
Set `SUBMIT_MODE: 'proxy'` in `public/js/config.js` (and keep the placeholder token there), then `npm start` → http://localhost:3000. Node 18+. Behind a reverse proxy, uncomment `app.set('trust proxy', 1)` in `server.js`.

## Step 3C — Secure mode on Vercel

1. Push to GitHub (`.env` is git-ignored) and import the repo in Vercel (preset **Other**).
2. **Settings → Environment Variables:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
3. Set `SUBMIT_MODE: 'proxy'`, commit, deploy. `vercel.json` serves `public/`; `api/lead.js` becomes `/api/lead`.

## Test checklist

| Action | Expected |
|---|---|
| Submit empty form | Red `[!]` errors, field shake, focus on first invalid field |
| Contact `abc` | "Invalid channel. Use +998901234567 or @username." |
| Valid submit | Button shows `TRANSMITTING...` with sweep bar → success dialog + REF, Telegram message |
| Placeholders still in config (direct) | Error dialog: "Telegram is not configured…" |
| Proxy mode without `.env` | Error dialog; server logs the missing variables |

Troubleshooting: `401` bad token · `400 chat not found` → wrong CHAT_ID or you never pressed Start / bot not in group · `403 bot was blocked` → unblock it · channel posts need admin rights.

## Effects reference

- **Glitch reveal:** `[data-reveal]` elements get `.is-visible` from an `IntersectionObserver`; `@keyframes glitch-in` (stepped) does slice jitter, red-channel text-shadow, flicker.
- **Scroll velocity:** `main.js` writes `--aber` (0–4px) from scroll speed → section titles split red/grey channels; a header also "tears" once as it leaves the top. A 3px red bar shows scroll progress.
- **Hover micro-glitch:** buttons and card titles, 220ms. Hero headline also bursts every ~4–8s.
- **`prefers-reduced-motion`:** all keyframes/transitions off, content shown immediately, counters and terminal render instantly.

## Production notes

- Tailwind CDN is for quick start; compile it for production (`npm i -D tailwindcss`, `npx tailwindcss -i in.css -o public/css/tailwind.css --minify`) and replace the CDN `<script>`.
- Backend: re-validation, length caps, honeypot, per-IP rate limit (per instance; add WAF/Upstash for strict limits).
- Replace placeholder brand details (IRONGRID, `@irongrid_ops`, email, phone) in `index.html`.
