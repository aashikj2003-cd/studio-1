'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const prod = process.env.NODE_ENV === 'production' || !!process.env.RENDER;
const base = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const cloud = !!(base && base.startsWith('https://') && key);

if (!cloud) {
  console.warn('WARNING: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured. Running in Preview/Demo Mode (website & WhatsApp work; DB storage disabled until env vars are added in Render).');
}

const html = fs.readFileSync(path.join(__dirname, 'index.html'));
const services = [
  'Hindu weddings', 'Christian weddings', 'Muslim weddings', 'Tamil weddings',
  'Traditional photography', 'Candid photography', 'Pre-wedding shoots',
  'Wedding films', 'Candid videos', 'Drone coverage', 'Engagements',
  'Receptions', 'Birthday photography', 'Baby & family portraits',
  'Maternity photography', 'Corporate events', 'Studio portraits',
  'Product photography', 'Album designing'
];

const rate = new Map();
function limit(req, scope, max) {
  const ip = prod ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : req.socket.remoteAddress;
  const k = scope + ':' + ip;
  const now = Date.now();
  for (const [a, v] of rate) if (v.exp < now) rate.delete(a);
  const v = rate.get(k) || { n: 0, exp: now + 60000 };
  v.n++;
  rate.set(k, v);
  return v.n <= max;
}

async function data(req, max = 16000) {
  if (!String(req.headers['content-type']).startsWith('application/json')) {
    throw Object.assign(Error('JSON required'), { status: 415 });
  }
  const bufs = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > max) throw Object.assign(Error('Request too large'), { status: 413 });
    bufs.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(bufs).toString());
  } catch {
    throw Object.assign(Error('Invalid JSON'), { status: 400 });
  }
}

async function remote(url, method = 'GET', body, extra = {}) {
  const r = await fetch(base + url, {
    method,
    headers: { apikey: key, Authorization: 'Bearer ' + key, ...extra },
    body,
    signal: AbortSignal.timeout(20000)
  });
  if (!r.ok) {
    console.error('Cloud operation failed', r.status);
    throw Object.assign(Error('Storage or database unavailable. Please try again.'), { status: 503 });
  }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function rows(table) {
  return await remote('/rest/v1/' + table + '?select=*&order=created.desc');
}

async function insert(table, obj) {
  const r = await remote('/rest/v1/' + table, 'POST', JSON.stringify(obj), {
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  });
  return r[0];
}

const fail = (message, status = 400) => {
  throw Object.assign(Error(message), { status });
};

const clean = (v, n, required = true) => {
  if (typeof v !== 'string' || v.length > n || (required && !v.trim())) {
    fail('Please check the required fields.');
  }
  return v.trim();
};

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;
  const m = req.method;

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  );

  const send = (code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(obj));
  };

  try {
    if (m === 'GET' && p === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    if (m === 'GET' && p === '/health') {
      return send(200, { ok: true, database: cloud ? 'connected' : 'not_configured' });
    }
    if (m === 'GET' && p === '/api/gallery') {
      if (!cloud) return send(200, []);
      const list = await rows('portfolio');
      return send(200, list.map(({ id, title, category, kind, url }) => ({ id, title, category, kind, url })));
    }
    if (m === 'POST' && p === '/api/enquiries') {
      if (!limit(req, 'enquiry', 8)) fail('Too many enquiries. Try again later.', 429);
      const d = await data(req);
      const item = {
        name: clean(d.name, 100),
        contact: clean(d.contact, 20),
        email: clean(d.email || '', 150, false),
        service: clean(d.service, 100),
        date: clean(d.date, 10),
        location: clean(d.location, 160),
        message: clean(d.message || '', 1500, false),
        consent: d.consent === true,
        status: 'New'
      };
      if (
        !/^\+?[\d ()-]{7,20}$/.test(item.contact) ||
        !services.includes(item.service) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
        !Number.isFinite(Date.parse(item.date)) ||
        new Date(item.date).toISOString().slice(0, 10) !== item.date ||
        (item.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)) ||
        !item.consent ||
        d.website
      ) {
        fail('Please check contact, event date and consent.');
      }
      if (!cloud) {
        const demoRef = 'KS-' + Math.floor(100000 + Math.random() * 900000);
        return send(201, { id: demoRef, mode: 'preview', note: 'Saved in preview mode. Configure Supabase env vars in Render for database storage.' });
      }
      const r = await insert('enquiries', item);
      return send(201, { id: r.id, mode: 'live' });
    }
    return send(404, { error: 'Not found' });
  } catch (e) {
    if (!e.status) console.error(e.message);
    if (!res.headersSent) send(e.status || 500, { error: e.status ? e.message : 'Server error. Please try again.' });
    else res.end();
  }
});

const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`KIRUBAI STUDIO ready on port ${PORT}; database: ${cloud ? 'connected' : 'preview mode'}`);
});
