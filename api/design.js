const L = require('./_lib');
const IMG_RE = /^\/api\/image\?p=(img)%2F[\w.\-]+$/;
const FONTS = ['Anton', 'Bebas Neue', 'Space Grotesk', 'Pacifico', 'Inter', 'Cairo', 'Lalezar', 'Reem Kufi'];
const num = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
function cleanObjs(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const o of arr.slice(0, 30)) {
    if (!o || typeof o !== 'object') continue;
    const c = { type: o.type, x: num(o.x, -200, 800, 300), y: num(o.y, -200, 900, 300), r: num(o.r, -20, 20, 0), s: num(o.s, 0.05, 10, 1), flip: !!o.flip, a: num(o.a, 0, 1, 1) };
    if (o.type === 'img') {
      if (!IMG_RE.test(String(o.src || ''))) continue;
      c.src = o.src; c.w = num(o.w, 5, 2000, 200); c.h = num(o.h, 5, 2000, 200);
    } else if (o.type === 'text') {
      c.text = L.clean(o.text, 200).replace(/ {2,}/g, ' ') || ' ';
      c.font = FONTS.includes(o.font) ? o.font : 'Inter';
      c.size = num(o.size, 8, 400, 64); c.color = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#111111'; c.bold = !!o.bold;
    } else if (o.type === 'shape') {
      if (!['star', 'heart', 'bolt', 'circle', 'moon', 'crown'].includes(o.kind)) continue;
      c.kind = o.kind; c.size = num(o.size, 10, 500, 110); c.color = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#ff4d1c';
    } else continue;
    out.push(c);
  }
  return out;
}
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const id = String((req.query && req.query.id) || '');
      if (!/^[a-z0-9]{6,16}$/.test(id)) return L.json(res, 400, { error: 'bad id' });
      const d = await L.getJSON('designs/' + id + '.json');
      if (!d) return L.json(res, 404, { error: 'not found' });
      return L.json(res, 200, { id: d.id, product: d.product, color: d.color, objs: d.objs, designerName: d.designerName || '', thumb: d.thumb || '' });
    }
    if (req.method !== 'POST') return L.json(res, 405, { error: 'method' });
    const b = L.body(req);
    const objs = { front: cleanObjs(b.objs && b.objs.front), back: cleanObjs(b.objs && b.objs.back) };
    if (!objs.front.length && !objs.back.length) return L.json(res, 400, { error: 'empty design' });
    const product = L.PRODUCTS.includes(b.product) ? b.product : 'classic';
    const color = L.COLORS.includes(b.color) ? b.color : L.COLORS[1];
    const id = L.rid(8);
    let thumb = '';
    const m = String(b.thumb || '').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (m) {
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length < 600 * 1024) {
        try { const r = await L.putFile('thumb/t.' + (m[1] === 'jpeg' ? 'jpg' : m[1]), buf, 'image/' + m[1]); thumb = '/api/image?p=' + encodeURIComponent(r.pathname); } catch (e) {}
      }
    }
    const dz = b.designer || {};
    const doc = {
      id, created: new Date().toISOString(), product, color, objs, thumb,
      designerCode: /^[a-z0-9]{6,16}$/.test(String(dz.code || '')) ? dz.code : '',
      designerName: L.clean(dz.name, 40), designerPhone: L.normPhone(dz.phone) || ''
    };
    await L.putJSON('designs/' + id + '.json', doc);
    L.json(res, 200, { ok: true, id });
  } catch (e) {
    L.json(res, 500, { error: 'design save failed' });
  }
};
