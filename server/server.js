// Order-taking backend: keeps the menu and orders, and sends payments to the
// Teya card terminal through POSLink. The phone/tablet app talks only to this
// server, so the Teya client secret never sits on a phone.
//
// Run:  node server.js          (settings come from .env next to this file)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { createTeyaClient, createMockClient } from './teya.js';

const here = path.dirname(fileURLToPath(import.meta.url));
loadDotEnv(path.join(here, '.env'));

const cfg = {
  port: Number(process.env.PORT ?? 8787),
  apiKey: process.env.APP_API_KEY ?? '',
  mock: process.env.TEYA_MOCK === '1',
  currency: process.env.CURRENCY ?? 'GBP',
  storeId: process.env.TEYA_STORE_ID ?? '',
  teya: {
    env: process.env.TEYA_ENV ?? 'staging',
    clientId: process.env.TEYA_CLIENT_ID ?? '',
    clientSecret: process.env.TEYA_CLIENT_SECRET ?? '',
    scopes: process.env.TEYA_SCOPES ?? 'payment_requests payment_requests/id stores/id/terminals',
  },
};

if (!cfg.apiKey) {
  console.error('APP_API_KEY is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
if (!cfg.mock && (!cfg.teya.clientId || !cfg.teya.clientSecret || !cfg.storeId)) {
  console.error('Set TEYA_CLIENT_ID, TEYA_CLIENT_SECRET and TEYA_STORE_ID, or TEYA_MOCK=1 to try without a terminal.');
  process.exit(1);
}

const teya = cfg.mock ? createMockClient() : createTeyaClient(cfg.teya);
const storeId = cfg.mock ? 'mock-store' : cfg.storeId;

// ---------- storage (JSON files; enough for one shop) ----------
const dataDir = path.join(here, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const menuFile = path.join(dataDir, 'menu.json');
const ordersFile = path.join(dataDir, 'orders.json');
if (!fs.existsSync(menuFile)) fs.copyFileSync(path.join(here, 'menu.sample.json'), menuFile);
const db = {
  menu: readJson(menuFile, { categories: [] }),
  orders: readJson(ordersFile, { seq: 0, list: [] }),
};
const saveOrders = () => writeJson(ordersFile, db.orders);

const FINAL = new Set(['SUCCESSFUL', 'FAILED', 'CANCELLED']);

// ---------- routes ----------
const routes = [
  ['GET', /^\/api\/health$/, () => ({ ok: true, mock: cfg.mock, currency: cfg.currency })],
  ['GET', /^\/api\/menu$/, () => db.menu],
  ['PUT', /^\/api\/menu$/, (_m, body) => {
    if (!Array.isArray(body?.categories)) throw httpError(400, 'categories must be a list');
    db.menu = body;
    writeJson(menuFile, db.menu);
    return db.menu;
  }],
  ['GET', /^\/api\/terminals$/, async () => {
    const r = await teya.listTerminals(storeId);
    return { terminals: r.terminals ?? r.data ?? [] };
  }],
  ['GET', /^\/api\/orders$/, (_m, _b, url) => {
    const since = Date.now() - 24 * 3600e3 * Number(url.searchParams.get('days') ?? 1);
    return { orders: db.orders.list.filter((o) => o.createdAt >= since).reverse() };
  }],
  ['POST', /^\/api\/orders$/, (_m, body) => {
    const order = buildOrder(body);
    db.orders.list.push(order);
    saveOrders();
    return order;
  }],
  ['PATCH', /^\/api\/orders\/([\w-]+)$/, (m, body) => {
    const o = findOrder(m[1]);
    if (body.status === 'cancelled' && o.status === 'paid') throw httpError(409, 'Paid orders cannot be cancelled here; refund on the terminal');
    if (['open', 'cancelled', 'done'].includes(body.status)) o.status = body.status;
    if (Array.isArray(body.items) && o.status === 'open' && !o.payment?.requestId) {
      Object.assign(o, buildOrder({ ...o, items: body.items }), { id: o.id, number: o.number, createdAt: o.createdAt });
    }
    saveOrders();
    return o;
  }],
  // Send the order total to a Teya terminal.
  ['POST', /^\/api\/orders\/([\w-]+)\/pay$/, async (m, body) => {
    const o = findOrder(m[1]);
    if (o.status === 'paid') throw httpError(409, 'Order already paid');
    if (o.payment?.requestId && !FINAL.has(o.payment.status)) return o; // already waiting on the terminal
    if (!body.terminalId) throw httpError(400, 'terminalId is required');
    const attempt = (o.payment?.attempt ?? 0) + 1;
    const r = await teya.createPayment({
      storeId,
      terminalId: body.terminalId,
      amountMinor: o.totalMinor,
      currency: cfg.currency,
      reference: `order-${o.number}-${attempt}`,
      idempotencyKey: `${o.id}-${attempt}`,
      eposInstanceId: 'teya-pos-app',
    });
    o.payment = { method: 'card', attempt, terminalId: body.terminalId, requestId: r.payment_request_id ?? r.id, status: r.status ?? 'NEW' };
    saveOrders();
    return o;
  }],
  // Refresh the card payment status from Teya.
  ['GET', /^\/api\/orders\/([\w-]+)\/payment$/, async (m) => {
    const o = findOrder(m[1]);
    if (o.payment?.method === 'card' && o.payment.requestId && !FINAL.has(o.payment.status)) {
      const p = await teya.getPayment(o.payment.requestId);
      o.payment.status = p.status ?? o.payment.status;
      if (o.payment.status === 'SUCCESSFUL') {
        o.status = 'paid';
        o.paidAt = Date.now();
        o.payment.details = pick(p, ['card_scheme', 'masked_pan', 'transaction_id', 'tip', 'approved_amount']);
      }
      saveOrders();
    }
    return o;
  }],
  ['POST', /^\/api\/orders\/([\w-]+)\/cancel-payment$/, async (m) => {
    const o = findOrder(m[1]);
    if (!o.payment?.requestId || FINAL.has(o.payment.status)) return o;
    await teya.cancelPayment(o.payment.requestId);
    o.payment.status = 'CANCELLING';
    saveOrders();
    return o;
  }],
  ['POST', /^\/api\/orders\/([\w-]+)\/cash$/, (m) => {
    const o = findOrder(m[1]);
    if (o.payment?.requestId && !FINAL.has(o.payment.status)) throw httpError(409, 'A card payment is in progress; cancel it first');
    o.status = 'paid';
    o.paidAt = Date.now();
    o.payment = { method: 'cash', status: 'SUCCESSFUL' };
    saveOrders();
    return o;
  }],
];

function buildOrder(body) {
  const prices = new Map(db.menu.categories.flatMap((c) => c.items.map((i) => [i.id, i])));
  const items = (body.items ?? []).map((line) => {
    const item = prices.get(line.itemId);
    if (!item) throw httpError(400, `Unknown menu item ${line.itemId}`);
    const qty = Math.max(1, Math.floor(Number(line.qty) || 1));
    return { itemId: item.id, name: item.name, priceMinor: item.priceMinor, qty, note: String(line.note ?? '').slice(0, 200) };
  });
  if (!items.length) throw httpError(400, 'Order has no items');
  return {
    id: body.id ?? `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    number: body.number ?? ++db.orders.seq,
    table: String(body.table ?? '').slice(0, 20),
    note: String(body.note ?? '').slice(0, 300),
    items,
    totalMinor: items.reduce((s, i) => s + i.priceMinor * i.qty, 0),
    currency: cfg.currency,
    status: 'open',
    createdAt: body.createdAt ?? Date.now(),
  };
}

function findOrder(id) {
  const o = db.orders.list.find((x) => x.id === id);
  if (!o) throw httpError(404, 'Order not found');
  return o;
}

// ---------- http plumbing ----------
const server = http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type, x-api-key');
  res.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const url = new URL(req.url, 'http://local');
  try {
    if (!keyOk(req.headers['x-api-key'])) throw httpError(401, 'Wrong or missing app key');
    const route = routes.find(([method, re]) => method === req.method && re.test(url.pathname));
    if (!route) throw httpError(404, 'Not found');
    const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : undefined;
    const out = await route[2](url.pathname.match(route[1]), body, url);
    send(res, 200, out);
  } catch (e) {
    if (!e.status || e.status >= 500) console.error(e);
    send(res, e.status && e.status < 500 ? e.status : 502, { error: e.message });
  }
});
server.listen(cfg.port, () => {
  console.log(`Order server on http://0.0.0.0:${cfg.port}  (${cfg.mock ? 'MOCK terminal' : `Teya ${cfg.teya.env}`}, ${cfg.currency})`);
});

function keyOk(given) {
  const a = Buffer.from(String(given ?? ''));
  const b = Buffer.from(cfg.apiKey);
  return a.length === b.length && timingSafeEqual(a, b);
}
function send(res, status, obj) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(obj));
}
function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 1e6) reject(httpError(413, 'Body too large'));
      else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(httpError(400, 'Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}
function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}
function writeJson(file, obj) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, file);
}
function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));
}
function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
