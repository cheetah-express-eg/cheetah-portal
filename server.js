const h = require('./lib/lib/app.js');
const handler = h.handler || h;
module.exports = (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.searchParams.get('dbg')) { res.end('url=' + req.url + ' m=' + req.method); return; }
  return handler(req, res);
};
