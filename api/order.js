const L = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.json(res, 405, { error: 'method' });
  try {
    const b = L.body(req);
    const name = L.clean(b.name, 60);
    const phone = L.normPhone(b.phone);
    if (name.length < 2) return L.json(res, 400, { error: 'name' });
    if (!phone) return L.json(res, 400, { error: 'phone' });
    const product = L.PRODUCTS.includes(b.product) ? b.product : null;
    const color = L.COLORS.includes(b.color) ? b.color : null;
    const size = L.SIZES.includes(b.size) ? b.size : null;
    const qty = Math.max(1, Math.min(99, parseInt(b.qty, 10) || 0));
    if (!product || !color || !size || !qty) return L.json(res, 400, { error: 'item' });
    const settings = await L.getSettings();

    // design record (saved by the client just before)
    let design = null;
    const designId = /^[a-z0-9]{6,16}$/.test(String(b.designId || '')) ? b.designId : '';
    if (designId) { try { design = await L.getJSON('designs/' + designId + '.json'); } catch (e) {} }
    const hasBack = !!(design && design.objs && design.objs.back && design.objs.back.length);
    const price = L.calc(settings, product, qty, hasBack || !!b.hasBack);

    // affiliate attribution
    let aff = null;
    const refId = /^[a-z0-9]{6,16}$/.test(String(b.refDesignId || '')) ? b.refDesignId : '';
    if (refId) {
      let ref = refId === designId ? design : null;
      if (!ref) { try { ref = await L.getJSON('designs/' + refId + '.json'); } catch (e) {} }
      const buyerCode = String(b.designerCode || '');
      if (ref && ref.designerCode && ref.designerCode !== buyerCode) {
        aff = { designId: refId, code: ref.designerCode, name: ref.designerName || '', phone: ref.designerPhone || '', rate: settings.commission, amount: Math.round(price.total * settings.commission) / 100 };
      }
    }
    const assets = [];
    if (design) for (const side of ['front', 'back']) for (const o of (design.objs[side] || [])) {
      if (o.type === 'img') assets.push({ side, type: 'img', url: o.src });
      else if (o.type === 'text') assets.push({ side, type: 'text', text: o.text, font: o.font, color: o.color });
      else assets.push({ side, type: 'shape', kind: o.kind, color: o.color });
    }
    const id = 'TK-' + L.rid(6).toUpperCase();
    const order = {
      id, created: new Date().toISOString(), status: 'new',
      customer: { name, phone, city: L.clean(b.city, 60), address: L.clean(b.address, 240), notes: L.clean(b.notes, 400) },
      item: { product, color, size, qty, hasBack: hasBack || !!b.hasBack },
      unit: price.unit, discount: price.discount, total: price.total,
      designId, thumb: (design && design.thumb) || '', assets,
      affiliate: aff, commissionPaid: false, lang: b.lang === 'en' ? 'en' : 'ar'
    };
    await L.putJSON('orders/' + id + '.json', order);
    L.json(res, 200, { ok: true, id, total: price.total });
  } catch (e) {
    L.json(res, 500, { error: 'order failed' });
  }
};
