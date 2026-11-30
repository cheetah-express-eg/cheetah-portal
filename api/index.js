const h = require('../server.js');
const handler = h.handler || h;
module.exports = (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.searchParams.get('dbg')) { res.end('url=' + req.url + ' host=' + req.headers.host + ' h=' + typeof h); return; }
  let p = u.searchParams.get('__p');
  if (p !== null) {
    u.searchParams.delete('__p');
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    req.url = (p || '/') + (u.search || '');
  }
  return handler(req, res);
};
