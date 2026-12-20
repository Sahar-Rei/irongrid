'use strict';

/**
 * Node.js + Express server:
 *   - serves the static site from ./public
 *   - exposes POST /api/lead which forwards the form to Telegram (token stays on the server)
 *
 * Run:  npm install && cp .env.example .env  (fill it in)  &&  npm start
 */
require('dotenv').config();

const path = require('path');
const express = require('express');
const { handleLead } = require('./lib/telegram');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
// If you deploy behind a reverse proxy (nginx, Render, Railway…) uncomment so req.ip is the real client IP:
// app.set('trust proxy', 1);

// Small body limit: the form is tiny, anything bigger is abuse
app.use(express.json({ limit: '10kb' }));

app.post('/api/lead', async (req, res) => {
  const result = await handleLead(req.body, { ip: req.ip });
  res.status(result.status).json(result.body);
});

// Static site (only ./public is exposed — server.js, .env, lib/ stay private)
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// Malformed JSON etc.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  res.status(400).json({ ok: false, error: 'Invalid request.' });
});

app.listen(PORT, () => {
  console.log(`IRONGRID is running → http://localhost:${PORT}`);
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    console.warn('⚠  TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID missing — create .env from .env.example');
  }
});
