'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { step } = require('./lib/engine');
const { scanRx } = require('./lib/scan');
const { watch } = require('./lib/watch');

const PORT = Number(process.env.PORT || 8099);
const ROOT = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.split('?')[0] === '/api/step') {
    let raw = '';
    req.on('data', (d) => { raw += d; if (raw.length > 8e6) req.destroy(); });
    req.on('end', async () => {
      let body;
      try {
        body = JSON.parse(raw || '{}');
      } catch {
        return json(res, 400, { ok: false, error: 'invalid_json', message: 'The request body is not valid JSON.' });
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return json(res, 400, { ok: false, error: 'invalid_json', message: 'The request body must be a JSON object.' });
      }
      if (body.mode !== 'factory' && body.mode !== 'store') {
        return json(res, 400, { ok: false, error: 'bad_request', message: 'mode must be "factory" or "store".' });
      }
      if (body.mode === 'store' && (!body.case || typeof body.case !== 'object')) {
        return json(res, 400, { ok: false, error: 'no_case', message: 'store mode needs a case object.' });
      }
      // a scanned prescription is only usable after a human confirmed it: refuse before spending a model call
      const rx = body.mode === 'store' && body.case && body.case.rx;
      if (rx && rx.source === 'scan' && rx.confirmed !== true) {
        return json(res, 409, { ok: false, error: 'rx_unconfirmed', message: 'The scanned prescription has not been confirmed by the operator.' });
      }
      try {
        const out = await step(body);
        json(res, 200, out);
      } catch (e) {
        json(res, 500, { ok: false, error: 'server_error', message: String(e && e.message || e) });
      }
    });
    return;
  }
  if (req.method === 'POST' && req.url.split('?')[0] === '/api/scan-rx') {
    let raw = '';
    req.on('data', (d) => { raw += d; if (raw.length > 14e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const body = JSON.parse(raw || '{}');
        const img = body.image || { data: body.image_data, mime: body.mime || 'image/jpeg' };
        if (!img || !img.data) return json(res, 400, { ok: false, error: 'no_image' });
        const out = await scanRx({ data: String(img.data).replace(/^data:[^;]+;base64,/, ''), mime: img.mime || 'image/jpeg' });
        json(res, 200, out);
      } catch (e) {
        json(res, 502, { ok: false, error: String(e && e.message || e) });
      }
    });
    return;
  }
  if (req.method === 'POST' && req.url.split('?')[0] === '/api/watch') {
    let raw = '';
    req.on('data', (d) => { raw += d; if (raw.length > 14e6) req.destroy(); });
    req.on('end', async () => {
      let body;
      try { body = JSON.parse(raw || '{}'); } catch { return json(res, 400, { ok: false, error: 'invalid_json' }); }
      const img = body.image;
      if (!img || !img.data) return json(res, 400, { ok: false, error: 'no_image' });
      try {
        const out = await watch({ image: { data: String(img.data).replace(/^data:[^;]+;base64,/, ''), mime: img.mime || 'image/jpeg' }, state: body.state, history: body.history });
        json(res, 200, out);
      } catch (e) {
        json(res, 502, { ok: false, error: String(e && e.message || e) });
      }
    });
    return;
  }
  if (req.url === '/api/health') return json(res, 200, { ok: true, model: require('./lib/engine').MODEL, uptime_s: Math.round(process.uptime()) });
  const url = req.url.split('?')[0];
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('no'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
});

server.listen(PORT, () => console.log(`NextStep on http://127.0.0.1:${PORT}`));
