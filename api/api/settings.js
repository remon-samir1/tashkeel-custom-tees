const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const s = await L.getSettings();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=120');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ commission: s.commission, whatsapp: s.whatsapp, prices: s.prices, backPrint: s.backPrint, discounts: s.discounts }));
  } catch (e) {
    L.json(res, 200, L.DEFAULTS);
  }
};
