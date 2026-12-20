/* ==========================================================================
   IRONGRID — main.js (vanilla JS, no dependencies)

   Sections
     1. Helpers
     2. HUD: clock, navbar state, mobile drawer
     3. Glitch scroll reveal (IntersectionObserver)
     4. Scroll progress + scroll-velocity chromatic aberration + header tear
     5. Hero: headline glitch bursts + terminal typing
     6. Animated counters
     7. Transmission form: validation → Telegram → result dialog
     8. Misc
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------ 1 */
  const CFG = window.APP_CONFIG || {};
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');

  /* ------------------------------------------------------------------ 2 */
  // Live UTC clock in the HUD
  const clock = $('#clock');
  function tickClock() {
    const d = new Date();
    clock.textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`;
  }
  tickClock();
  setInterval(tickClock, 1000);

  // Mobile drawer (slide-in). `inert` keeps its links out of the tab order while closed.
  const burger = $('#menu-toggle');
  const drawer = $('#drawer');
  const overlay = $('#drawer-overlay');
  let lastFocus = null;

  function setDrawer(open) {
    if (open) lastFocus = document.activeElement;
    drawer.classList.toggle('open', open);
    overlay.classList.toggle('open', open);
    drawer.inert = !open;
    drawer.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) $('#drawer-close').focus();
    else if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  burger.addEventListener('click', () => setDrawer(true));
  $('#drawer-close').addEventListener('click', () => setDrawer(false));
  overlay.addEventListener('click', () => setDrawer(false));
  $$('a', drawer).forEach((a) => a.addEventListener('click', () => {
    // close without restoring focus to the burger (we're scrolling to the target)
    lastFocus = null; setDrawer(false);
  }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) setDrawer(false); });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches && drawer.classList.contains('open')) setDrawer(false); });

  /* ------------------------------------------------------------------ 3 */
  // Stagger: children of [data-stagger] get an incrementing --i (animation-delay = i * 80ms)
  $$('[data-stagger]').forEach((group) => {
    $$(':scope > [data-reveal]', group).forEach((el, i) => el.style.setProperty('--i', i));
  });

  const revealEls = $$('[data-reveal]');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');   // CSS runs the glitch-in keyframes
        revealObserver.unobserve(entry.target);     // once per element
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ------------------------------------------------------------------ 4 */
  const navbar = $('#navbar');
  const progress = $('#progress');
  const root = document.documentElement;
  let lastY = window.scrollY;
  let aber = 0;                 // current aberration (px)
  let rafId = 0;

  /** Runs on every animation frame while there is scroll energy to dissipate. */
  function frame() {
    const y = window.scrollY;
    const max = root.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
    navbar.classList.toggle('is-scrolled', y > 12);

    if (!reduceMotion) {
      const velocity = Math.abs(y - lastY);                       // px per frame
      const target = Math.min(velocity / 18, 1) * 4;               // 0–4px of red/grey channel split
      aber = Math.max(target, aber * 0.88);                        // fast attack, smooth decay
      if (aber < 0.05) aber = 0;
      root.style.setProperty('--aber', aber.toFixed(2));
    }
    lastY = y;
    rafId = (aber > 0) ? requestAnimationFrame(frame) : 0;
  }
  window.addEventListener('scroll', () => { if (!rafId) rafId = requestAnimationFrame(frame); }, { passive: true });
  frame();

  // Horizontal "tear" on a section header the moment it scrolls off the top of the viewport
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const tearObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting || entry.boundingClientRect.top >= 0) return;   // only when leaving through the top
        const el = entry.target;
        el.classList.remove('tear'); void el.offsetWidth;                         // restart animation
        el.classList.add('tear');
        setTimeout(() => el.classList.remove('tear'), 400);
      });
    }, { threshold: 0 });
    $$('[data-section-head]').forEach((el) => tearObserver.observe(el));
  }

  /* ------------------------------------------------------------------ 5 */
  // Random glitch bursts on the hero headline (+ on hover)
  const heroTitle = $('#hero-title');
  function burst() {
    heroTitle.classList.remove('glitching'); void heroTitle.offsetWidth;
    heroTitle.classList.add('glitching');
    setTimeout(() => heroTitle.classList.remove('glitching'), 360);
  }
  if (!reduceMotion) {
    heroTitle.addEventListener('mouseenter', burst);
    (function schedule() { setTimeout(() => { if (!document.hidden) burst(); schedule(); }, 4500 + Math.random() * 4000); })();
  }

  // Terminal: type the lines that are already in the <pre> (they stay readable without JS)
  const term = $('#term');
  const termLines = term.textContent.replace(/\s+$/, '').split('\n');
  function renderLine(line) {
    const safe = line.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    if (line.startsWith('$')) return `<span class="cmd">${safe}</span>`;
    if (line.startsWith('[ OK ]')) return `<span class="ok">[ OK ]</span>${safe.slice(6)}`;
    return safe;
  }
  function typeTerminal() {
    const cursor = '<span class="cursor"></span>';
    if (reduceMotion) { term.innerHTML = termLines.map(renderLine).join('\n') + cursor; return; }
    let li = 0, ci = 0, out = [];
    term.innerHTML = cursor;
    (function step() {
      if (li >= termLines.length) return;
      const line = termLines[li];
      ci += 2;                                                     // 2 chars per tick keeps it snappy
      const shown = line.slice(0, ci);
      term.innerHTML = out.concat(renderLine(shown)).join('\n') + cursor;
      if (ci >= line.length) { out.push(renderLine(line)); li++; ci = 0; setTimeout(step, line.startsWith('[ OK ]') ? 180 : 320); }
      else setTimeout(step, 18);
    })();
  }
  // start typing when the terminal first becomes visible
  if ('IntersectionObserver' in window) {
    const termObserver = new IntersectionObserver((entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) { obs.disconnect(); setTimeout(typeTerminal, 350); }
    }, { threshold: 0.3 });
    termObserver.observe(term);
  } else typeTerminal();

  /* ------------------------------------------------------------------ 6 */
  const fmt = (v, dec) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  function runCounter(el) {
    const target = parseFloat(el.dataset.target);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    if (reduceMotion) { el.textContent = fmt(target, dec); return; }
    const t0 = performance.now(), dur = 1500;
    (function tick(now) {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)), dec);   // ease-out cubic
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  const counters = $$('[data-counter]');
  if ('IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { runCounter(e.target); counterObserver.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach((el) => counterObserver.observe(el));
  } else counters.forEach(runCounter);

  /* ------------------------------------------------------------------ 7 */
  const form = $('#lead-form');
  const submitBtn = $('#submit-btn');
  const messageField = $('#message');
  const messageCount = $('#message-count');
  const dialog = $('#result-dialog');
  let isSubmitting = false;

  const normalizeSpaces = (s) => s.replace(/\s+/g, ' ').trim();

  /** Accepts "+998 90 123-45-67" or "@username" / "username". Returns the cleaned value or null. */
  function normalizeContact(raw) {
    const value = raw.trim();
    const phone = value.replace(/[\s\-().]/g, '');
    if (/^\+?\d{7,15}$/.test(phone)) return phone;
    const handle = value.replace(/^@/, '');
    if (/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(handle)) return '@' + handle;
    return null;
  }

  function validate(values) {
    const errors = {};
    const name = normalizeSpaces(values.name);
    const contact = normalizeContact(values.contact);
    const service = values.service.trim();
    const message = values.message.trim();
    if (name.length < 2) errors.name = 'Callsign required (min 2 characters).';
    if (!contact) errors.contact = 'Invalid channel. Use +998901234567 or @username.';
    if (!service) errors.service = 'Select an operation.';
    if (message.length < 10) errors.message = 'Brief too short (min 10 characters).';
    return { data: { name, contact, service, message }, errors };
  }

  function setFieldError(field, message) {
    const input = form.elements[field];
    const out = $(`[data-error-for="${field}"]`);
    const wrap = input.closest('.fld');
    out.textContent = message || '';
    if (message) { input.setAttribute('aria-invalid', 'true'); wrap.classList.remove('is-invalid'); void wrap.offsetWidth; wrap.classList.add('is-invalid'); }
    else { input.removeAttribute('aria-invalid'); wrap.classList.remove('is-invalid'); }
  }
  const FIELDS = ['name', 'contact', 'service', 'message'];
  FIELDS.forEach((n) => {
    const el = form.elements[n];
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => setFieldError(n, ''));
  });
  messageField.addEventListener('input', () => { messageCount.textContent = messageField.value.length; });

  /* ----- Telegram message (HTML parse mode) ----- */
  const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function makeRef() {
    const a = new Uint8Array(3); crypto.getRandomValues(a);
    return 'TX-' + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function buildTelegramMessage(d, ref) {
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

  const isPlaceholder = (v) => !v || v === 'BOT_TOKEN' || v === 'CHAT_ID';

  /** Sends the lead. Resolves with { ref }. Throws an Error with a friendly message on failure. */
  async function sendLead(data) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CFG.REQUEST_TIMEOUT_MS || 15000);
    try {
      let response, ref;
      if (CFG.SUBMIT_MODE === 'proxy') {
        // Secure path: token stays on the server (server.js / api/lead.js)
        response = await fetch(CFG.PROXY_URL || '/api/lead', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, website: form.elements.website.value }),   // honeypot value
          signal: controller.signal
        });
      } else {
        // Direct path: Telegram Bot API sendMessage (testing only — token is visible in the browser)
        if (isPlaceholder(CFG.BOT_TOKEN) || isPlaceholder(CFG.CHAT_ID)) {
          throw new Error('Telegram is not configured. Set BOT_TOKEN and CHAT_ID in public/js/config.js (see README).');
        }
        ref = makeRef();
        response = await fetch(`https://api.telegram.org/bot${CFG.BOT_TOKEN}/sendMessage`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: CFG.CHAT_ID, text: buildTelegramMessage(data, ref), parse_mode: 'HTML', disable_web_page_preview: true }),
          signal: controller.signal
        });
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.ok === false) {
        console.error('Transmission failed:', response.status, payload);   // details for the developer
        throw new Error(payload.description || payload.error || `Request failed (${response.status}).`);
      }
      return { ref: payload.ref || ref || '' };
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Connection timed out. Check your network and retry.');
      if (err instanceof TypeError) throw new Error('Network error. Check your connection and retry.');
      throw err;
    } finally { clearTimeout(timer); }
  }

  /* ----- Result dialog ----- */
  function showResult(state, title, text, ref) {
    dialog.dataset.state = state;
    $('#result-tag').textContent = state === 'ok' ? '// STATUS: 200 OK' : '// STATUS: TRANSMISSION ERROR';
    $('#result-title').textContent = title;
    $('#result-text').textContent = text;
    $('#result-ref').textContent = ref ? `REF: ${ref}` : '';
    if (!dialog.open) dialog.showModal();
    $('#result-close').focus();
  }
  $('#result-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });   // click on backdrop

  function setLoading(loading) {
    isSubmitting = loading;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitBtn.setAttribute('aria-busy', String(loading));
    $('.btn-label', submitBtn).textContent = loading ? 'TRANSMITTING...' : 'Transmit';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const { data, errors } = validate({
      name: form.elements.name.value, contact: form.elements.contact.value,
      service: form.elements.service.value, message: form.elements.message.value
    });
    FIELDS.forEach((n) => setFieldError(n, errors[n]));
    const firstInvalid = FIELDS.find((n) => errors[n]);
    if (firstInvalid) { form.elements[firstInvalid].focus(); return; }

    setLoading(true);
    try {
      const { ref } = await sendLead(data);
      form.reset(); messageCount.textContent = '0';
      showResult('ok', 'Transmission received', 'Your request is in the queue. An operator will contact you within 2 hours on working days.', ref);
    } catch (err) {
      showResult('error', 'Transmission failed', err.message || 'Something went wrong. Please try again.');
    } finally { setLoading(false); }
  });

  /* ------------------------------------------------------------------ 8 */
  // CTA buttons: after the smooth scroll starts, move focus to the first form field
  $$('[data-focus-form]').forEach((cta) => cta.addEventListener('click', () => {
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), reduceMotion ? 0 : 800);
  }));
  $('#year').textContent = new Date().getFullYear();
})();
