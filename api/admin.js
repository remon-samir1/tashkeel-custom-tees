const L = require('./_lib');
const STATUSES = ['new', 'contacted', 'printing', 'delivered', 'cancelled'];
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.json(res, 405, { error: 'method' });
  if (!process.env.ADMIN_PASSCODE) return L.json(res, 503, { error: 'ADMIN_PASSCODE is not set on the server' });
  if (!L.adminOK(req)) { await new Promise((r) => setTimeout(r, 700)); return L.json(res, 401, { error: 'bad passcode' }); }
  try {
    const b = L.body(req);
    const act = b.action || 'load';
    if (act === 'status' || act === 'paid') {
      const id = String(b.id || '');
      if (!/^TK-[A-Z0-9]{6}$/.test(id)) return L.json(res, 400, { error: 'id' });
      const o = await L.getJSON('orders/' + id + '.json');
      if (!o) return L.json(res, 404, { error: 'not found' });
      if (act === 'status') { if (!STATUSES.includes(b.status)) return L.json(res, 400, { error: 'status' }); o.status = b.status; }
      else o.commissionPaid = !!b.paid;
      await L.putJSON('orders/' + id + '.json', o);
      return L.json(res, 200, { ok: true });
    }
    if (act === 'saveSettings') {
      const s = b.settings || {};
      const n = (v, a, z, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(z, v)) : d; };
      const cur = await L.getSettings();
      const next = {
        commission: n(s.commission, 0, 90, cur.commission),
        whatsapp: L.normPhone(s.whatsapp) || cur.whatsapp,
        prices: { classic: n(s.prices && s.prices.classic, 1, 100000, cur.prices.classic), oversized: n(s.prices && s.prices.oversized, 1, 100000, cur.prices.oversized), heavy: n(s.prices && s.prices.heavy, 1, 100000, cur.prices.heavy) },
        backPrint: n(s.backPrint, 0, 100000, cur.backPrint),
        discounts: cur.discounts
      };
      await L.putJSON('settings.json', next);
      return L.json(res, 200, { ok: true, settings: next });
    }
    // load everything
    const settings = await L.getSettings();
    const blobs = (await L.listAll('orders/')).sort((a, c) => new Date(c.uploadedAt) - new Date(a.uploadedAt)).slice(0, 400);
    const orders = [];
    for (let i = 0; i < blobs.length; i += 20) {
      const part = await Promise.all(blobs.slice(i, i + 20).map((x) => fetch(x.url + '?v=' + new Date(x.uploadedAt).getTime(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
      orders.push(...part.filter(Boolean));
    }
    orders.sort((a, c) => new Date(c.created) - new Date(a.created));
    const designers = {};
    for (const o of orders) {
      if (!o.affiliate || o.status === 'cancelled') continue;
      const d = (designers[o.affiliate.code] = designers[o.affiliate.code] || { code: o.affiliate.code, name: '', phone: '', orders: 0, sales: 0, commission: 0, paid: 0 });
      d.name = d.name || o.affiliate.name; d.phone = d.phone || o.affiliate.phone;
      d.orders++; d.sales += o.total; d.commission += o.affiliate.amount;
      if (o.commissionPaid) d.paid += o.affiliate.amount;
    }
    L.json(res, 200, { ok: true, settings, orders, designers: Object.values(designers).sort((a, c) => c.commission - a.commission) });
  } catch (e) {
    L.json(res, 500, { error: 'server error' });
  }
};
