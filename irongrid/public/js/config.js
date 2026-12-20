/* ==========================================================================
   Frontend configuration — edit this file.

   TWO WAYS TO SEND THE FORM TO TELEGRAM
   ---------------------------------------------------------------------------
   1) 'direct'  Browser → Telegram Bot API.
                Fastest way to test locally. ⚠ BOT_TOKEN is visible to anyone who
                opens DevTools. Use ONLY for local testing / throw-away bots.

   2) 'proxy'   Browser → YOUR backend (/api/lead) → Telegram.
                The token lives in server environment variables and never reaches
                the browser. ✅ Use this in production.
                Backends are included: server.js (Express) and api/lead.js (Vercel).
   ========================================================================== */

window.APP_CONFIG = {
  // 'direct' (quick test) or 'proxy' (secure, production)
  SUBMIT_MODE: 'direct',

  // ---- Used only when SUBMIT_MODE === 'direct' -----------------------------
  BOT_TOKEN: 'BOT_TOKEN',   // e.g. '123456789:AAE-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
  CHAT_ID: 'CHAT_ID',       // e.g. '123456789' (user) or '-1001234567890' (group/channel)

  // ---- Used only when SUBMIT_MODE === 'proxy' ------------------------------
  PROXY_URL: '/api/lead',

  // Network timeout for the submit request (milliseconds)
  REQUEST_TIMEOUT_MS: 15000
};
