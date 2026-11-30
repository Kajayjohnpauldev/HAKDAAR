/*
 * Hakdaar server — zero dependencies, Node 18+.
 *
 *   GET  /                 the voice app (static files in /public)
 *   GET  /api/health       { ok: true }
 *   GET  /api/schemes      the scheme catalogue the engine uses (for transparency)
 *   POST /api/events       anonymous funnel events: flow_start, results, apply_done
 *   GET  /api/stats        counts + completion rate, the success metric from the pitch
 *
 * No personal data is stored: events carry only a type and a language code.
 * No API keys are needed. All speech runs in the browser.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const Schemes = require('./public/js/schemes.js');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'
};

const ALLOWED_EVENTS = new Set(['flow_start', 'results', 'results_empty', 'apply_done']);
const stats = { since: new Date().toISOString(), events: {}, byLang: {} };

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    // the page needs the microphone on its own origin
    'Permissions-Policy': 'microphone=(self)'
  });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > limit) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function summary() {
  const e = stats.events;
  const started = e.flow_start || 0;
  const done = e.apply_done || 0;
  return {
    since: stats.since,
    started,
    reached_results: (e.results || 0) + (e.results_empty || 0),
    applications_prepared: done,
    completion_rate: started ? Math.round((done / started) * 1000) / 10 + '%' : 'n/a',
    by_language: stats.byLang
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/health') return send(res, 200, { ok: true });
    if (url.pathname === '/api/stats') return send(res, 200, summary());
    if (url.pathname === '/api/schemes') {
      return send(res, 200, Schemes.SCHEMES.map((s) => ({ id: s.id, level: s.level, name: s.name, source: s.source, verified: Schemes.VERIFIED })));
    }
    if (url.pathname === '/api/events' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req, 2000)) || '{}');
      if (!ALLOWED_EVENTS.has(body.type)) return send(res, 400, { error: 'unknown event' });
      const lang = ['en', 'hi', 'te'].includes(body.lang) ? body.lang : 'other';
      stats.events[body.type] = (stats.events[body.type] || 0) + 1;
      stats.byLang[lang] = stats.byLang[lang] || {};
      stats.byLang[lang][body.type] = (stats.byLang[lang][body.type] || 0) + 1;
      return send(res, 204, '');
    }

    // static files
    let file = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (!file || file.endsWith('/') || file.endsWith('\\')) file = path.join(file, 'index.html');
    const full = path.join(PUBLIC, file);
    if (!full.startsWith(PUBLIC)) return send(res, 403, { error: 'forbidden' });
    fs.readFile(full, (err, buf) => {
      if (err) {
        // unknown paths fall back to the app so shared links like /?lang=te always work
        return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, html) => (e2 ? send(res, 404, { error: 'not found' }) : send(res, 200, html, TYPES['.html'])));
      }
      send(res, 200, buf, TYPES[path.extname(full)] || 'application/octet-stream');
    });
  } catch (e) {
    send(res, 400, { error: 'bad request' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Hakdaar is running on http://localhost:${PORT}`));
}
module.exports = server;
