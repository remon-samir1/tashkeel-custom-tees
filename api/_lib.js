const crypto = require('crypto');
const blob = () => import('@vercel/blob');

const DEFAULTS = {
  commission: 10,
  whatsapp: '201211487951',
  prices: { classic: 350, oversized: 420, heavy: 480 },
  backPrint: 60,
  discounts: [[12, 0.15], [6, 0.1]]
};
const PRODUCTS = ['classic', 'oversized', 'heavy'];
const COLORS = ['#f1f1ef', '#16161a', '#222c4a', '#d9c8a6', '#4d5442', '#b3262e', '#8fb8e0', '#e9b5c2'];
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

const rid = (n = 10) => {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = crypto.randomBytes(n);
  let s = '';
  for (let i = 0; i < n; i++) s += a[b[i] % a.length];
  return s;
};
const json = (res, code, obj) => {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
};
const body = (req) => {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  return b && typeof b === 'object' ? b : {};
};

async function getJSON(key) {
  const { list } = await blob();
  const { blobs } = await list({ prefix: key, limit: 5 });
  const b = blobs.find((x) => x.pathname === key);
  if (!b) return null;
  const r = await fetch(b.url + '?v=' + new Date(b.uploadedAt).getTime(), { cache: 'no-store' });
  return r.ok ? r.json() : null;
}
async function putJSON(key, obj) {
  const { put } = await blob();
  await put(key, JSON.stringify(obj), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
}
async function listAll(prefix) {
  const { list } = await blob();
  let cursor, out = [];
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}
async function putFile(name, buf, type) {
  const { put } = await blob();
  return put(name, buf, { access: 'public', addRandomSuffix: true, contentType: type });
}
async function getSettings() {
  let s = null;
  try { s = await getJSON('settings.json'); } catch (e) {}
  return { ...DEFAULTS, ...(s || {}), prices: { ...DEFAULTS.prices, ...((s && s.prices) || {}) } };
}
function calc(settings, product, qty, hasBack) {
  const base = settings.prices[product];
  const unit = base + (hasBack ? settings.backPrint : 0);
  let d = 0;
  for (const [q, v] of settings.discounts) if (qty >= q) { d = v; break; }
  return { unit, discount: d, total: Math.round(unit * qty * (1 - d)) };
}
function normPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  const arabic = String(p || '').replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632);
  d = arabic.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (/^01\d{9}$/.test(d)) d = '2' + d;
  else if (/^1\d{9}$/.test(d)) d = '20' + d;
  return /^\d{10,15}$/.test(d) ? d : null;
}
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
function adminOK(req) {
  const pass = process.env.ADMIN_PASSCODE;
  if (!pass) return false;
  const given = clean(body(req).pass, 100);
  const a = Buffer.from(given), b = Buffer.from(pass);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
module.exports = { DEFAULTS, PRODUCTS, COLORS, SIZES, rid, json, body, getJSON, putJSON, listAll, putFile, getSettings, calc, normPhone, clean, adminOK, blob };
