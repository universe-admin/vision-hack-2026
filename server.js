'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { step } = require('./lib/engine');
const { scanRx } = require('./lib/scan');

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
      try {
        const body = JSON.parse(raw || '{}');
        const out = await step(body);
        json(res, 200, out);
      } catch (e) {
        json(res, 500, { error: String(e && e.message || e) });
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
