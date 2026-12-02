const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const p = String((req.query && req.query.p) || '');
    if (!/^(img|thumb)\/[\w.\-]+$/.test(p)) { res.statusCode = 400; return res.end('bad'); }
    const { list } = await L.blob();
    const { blobs } = await list({ prefix: p, limit: 5 });
    const b = blobs.find((x) => x.pathname === p);
    if (!b) { res.statusCode = 404; return res.end('nf'); }
    const r = await fetch(b.url);
    if (!r.ok) { res.statusCode = 502; return res.end('err'); }
    const buf = Buffer.from(await r.arrayBuffer());
    res.statusCode = 200;
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(buf);
  } catch (e) {
    res.statusCode = 500; res.end('err');
  }
};
