const h = require('../lib/lib/3-app18.js.js');
const handler = h.handler || h;
module.exports = (req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = u.searchParams.get('__p');
  if (p !== null) {
    u.searchParams.delete('__p');
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    req.url = (p || '/') + (u.search || '');
  }
  return handler(req, res);
};
