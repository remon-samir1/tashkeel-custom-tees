const L = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.json(res, 405, { error: 'method' });
  try {
    const d = String(L.body(req).data || '');
    const m = d.match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return L.json(res, 400, { error: 'bad image' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 3.4 * 1024 * 1024) return L.json(res, 413, { error: 'too large' });
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const r = await L.putFile('img/u.' + ext, buf, 'image/' + m[1]);
    L.json(res, 200, { ok: true, url: '/api/image?p=' + encodeURIComponent(r.pathname) });
  } catch (e) {
    L.json(res, 500, { error: 'upload failed' });
  }
};
