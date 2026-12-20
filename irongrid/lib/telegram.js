'use strict';

/**
 * Shared server-side logic for BOTH backends (Express server.js and Vercel api/lead.js):
 *   - re-validates the form (never trust the browser)
 *   - basic in-memory rate limiting + honeypot
 *   - sends a formatted, timestamped message through the Telegram Bot API
 *
 * The bot token and chat id are read from environment variables only:
 *   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
 * They are never sent to the browser or written to logs.
 */

const crypto = require('crypto');

const TELEGRAM_API = 'https://api.telegram.org';
const LIMITS = { name: 80, contact: 64, service: 80, message: 2000 };

/* ---------- sanitising & validation ---------- */

/** Strip control chars (keeps \n), trim, and cap the length. */
function clean(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, max);
}

/** Escape for Telegram parse_mode=HTML. */
function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** "+998 90 123-45-67" -> "+998901234567", "anna" -> "@anna", otherwise null. */
function normalizeContact(raw) {
  const value = raw.trim();
  const phone = value.replace(/[\s\-().]/g, '');
  if (/^\+?\d{7,15}$/.test(phone)) return phone;
  const handle = value.replace(/^@/, '');
  if (/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(handle)) return '@' + handle;
  return null;
}

function validate(body) {
  const errors = {};
  const name = clean(body.name, LIMITS.name).replace(/\s+/g, ' ');
  const contact = normalizeContact(clean(body.contact, LIMITS.contact));
  const service = clean(body.service, LIMITS.service);
  const message = clean(body.message, LIMITS.message);

  if (name.length < 2) errors.name = 'Callsign is too short.';
  if (!contact) errors.contact = 'Enter a valid phone number or Telegram @username.';
  if (!service) errors.service = 'Operation is required.';
  if (message.length < 10) errors.message = 'Brief is too short.';

  return { errors, data: { name, contact, service, message } };
}

/** Short reference id, e.g. TX-9F3A1C (shown in the Telegram message and to the visitor). */
function makeRef() {
  return 'TX-' + crypto.randomBytes(3).toString('hex').toUpperCase();
}

/** Telegram message (HTML parse mode) with a UTC timestamp. */
function buildMessage(d, ref) {
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  return [
    `🛰 <b>INCOMING TRANSMISSION</b>  <code>${ref}</code>`,
    '━━━━━━━━━━━━━━━━',
    `👤 <b>Callsign:</b> ${escapeHtml(d.name)}`,
    `📡 <b>Contact:</b> ${escapeHtml(d.contact)}`,
    `⚙️ <b>Operation:</b> ${escapeHtml(d.service)}`,
    '',
    '📝 <b>Brief:</b>',
    escapeHtml(d.message),
    '━━━━━━━━━━━━━━━━',
    `🕒 <code>${stamp}</code>`
  ].join('\n');
}

/* ---------- naive rate limiter (per IP) ----------
 * In-memory = per server instance. It's a cheap first line of defence; on serverless
 * (Vercel) each instance has its own counter, so add Vercel WAF / Upstash for strict limits. */
const hits = new Map();
function isRateLimited(key, max = 5, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return true; }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();   // memory guard
  return false;
}

/* ---------- main entry point ---------- */

/**
 * @param {object} body   parsed JSON from the browser
 * @param {{ip?: string}} meta
 * @returns {Promise<{status:number, body:object}>}
 */
async function handleLead(body, meta = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { status: 400, body: { ok: false, error: 'Invalid request body.' } };
  }

  // Honeypot: real users never fill the hidden "website" field. Pretend success, send nothing.
  if (body.website) return { status: 200, body: { ok: true } };

  if (isRateLimited(meta.ip || 'unknown')) {
    return { status: 429, body: { ok: false, error: 'Too many transmissions. Try again later.' } };
  }

  const { errors, data } = validate(body);
  if (Object.keys(errors).length) {
    return { status: 400, body: { ok: false, error: 'Please check the form fields.', errors } };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('[lead] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are not set.');
    return { status: 500, body: { ok: false, error: 'Server is not configured.' } };
  }

  const ref = makeRef();
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: buildMessage(data, ref),
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(10000)
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok || !json.ok) {
      // Log Telegram's reason for YOU; give the visitor a generic message.
      console.error('[lead] Telegram rejected the message:', res.status, json.description);
      return { status: 502, body: { ok: false, error: 'Could not deliver your transmission. Try again later.' } };
    }
    return { status: 200, body: { ok: true, ref } };
  } catch (err) {
    console.error('[lead] Network error talking to Telegram:', err.name);
    return { status: 502, body: { ok: false, error: 'Could not deliver your transmission. Try again later.' } };
  }
}

module.exports = { handleLead, validate, buildMessage, normalizeContact, clean, makeRef };
