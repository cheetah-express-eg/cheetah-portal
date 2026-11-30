// Cheetah Express merchant portal. No dependencies. Node 22+. Data in Supabase (REST).
const http = require('http');
const crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'change-me-now';
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = process.env.SUPABASE_SECRET_KEY || '';
async function rest(method, table, { q = '', body, one = false } = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${table}${q ? '?' + q : ''}`, {
    method,
    headers: { apikey: SB_KEY, 'Content-Type': 'application/json', Prefer: method === 'GET' ? '' : 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) { const e = new Error(`db ${r.status} ${text.slice(0, 200)}`); e.status = r.status; e.body = text; throw e; }
  const j = text ? JSON.parse(text) : [];
  return one ? (j[0] || null) : j;
}
const enc = encodeURIComponent;
const STATUSES = ['تم الاستلام', 'خرج للتوصيل', 'تم التسليم', 'مرتجع'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const today = () => new Date().toISOString().slice(0, 10);

const css = `*{box-sizing:border-box}body{margin:0;font-family:Tahoma,'Noto Sans Arabic',Arial,sans-serif;background:#f4f1ea;color:#222;font-size:18px}
header{background:#e8710a;color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center}
header b{font-size:22px}header a{color:#fff;text-decoration:underline;font-size:16px}
main{max-width:760px;margin:0 auto;padding:16px}
.card{background:#fff;border-radius:12px;padding:16px;margin-bottom:14px;box-shadow:0 1px 4px #0002}
label{display:block;margin:10px 0 4px;font-weight:bold}
input,select{width:100%;padding:12px;font-size:18px;border:1px solid #bbb;border-radius:8px;font-family:inherit}
button{background:#e8710a;color:#fff;border:0;border-radius:8px;padding:12px 18px;font-size:18px;margin-top:14px;width:100%;font-family:inherit}
button.small{width:auto;margin:0;padding:8px 12px;font-size:16px}
.err{background:#fde2e2;color:#a00;padding:10px;border-radius:8px;margin-bottom:10px}
.ok{background:#dff3e0;color:#176b1e;padding:10px;border-radius:8px;margin-bottom:10px}
.ship{border-right:6px solid #e8710a}.ship .row{display:flex;justify-content:space-between;padding:3px 0}
.badge{display:inline-block;padding:3px 10px;border-radius:12px;color:#fff;font-size:15px}
.s0{background:#777}.s1{background:#2a6fd6}.s2{background:#1f9d3a}.s3{background:#c0392b}
.link{text-align:center;margin-top:12px}.link a{color:#e8710a}`;
const page = (title, body, user) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body>
<header><b>تشيتا إكسبريس</b>${user ? `<form method="post" action="/logout" style="margin:0"><button class="small" style="background:#fff3;">خروج</button></form>` : ''}</header><main>${body}</main></body></html>`;

const send = (res, code, html, headers = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', ...headers }); res.end(html); };
const redirect = (res, to, headers = {}) => { res.writeHead(303, { Location: to, ...headers }); res.end(); };
const cookieOpts = 'Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000';
async function readForm(req) { let b = ''; for await (const c of req) { b += c; if (b.length > 20000) break; } return Object.fromEntries(new URLSearchParams(b)); }
async function getSession(req) {
  const m = /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie || ''); if (!m) return null;
  return await rest('GET', 'sessions', { q: 'token=eq.' + m[1], one: true });
}
async function newSession(mid, isAdmin) { const t = crypto.randomBytes(24).toString('hex'); await rest('POST', 'sessions', { body: { token: t, merchant_id: mid, is_admin: !!isAdmin, created: Date.now() } }); return t; }
const badge = s => `<span class="badge s${Math.max(0, STATUSES.indexOf(s))}">${esc(s)}</span>`;

const loginForm = (err, ok) => page('دخول', `<div class="card"><h2>تسجيل الدخول</h2>${err ? `<div class="err">${esc(err)}</div>` : ''}${ok ? `<div class="ok">${esc(ok)}</div>` : ''}
<form method="post" action="/login"><label>اسم المستخدم</label><input name="username" autocomplete="username" required><label>كلمة السر</label><input name="password" type="password" autocomplete="current-password" required><button>دخول</button></form>
<div class="link">لسه معندكش حساب؟ <a href="/signup">سجّل حساب جديد</a></div></div>`);
const signupForm = err => page('حساب جديد', `<div class="card"><h2>حساب جديد للتاجر</h2>${err ? `<div class="err">${esc(err)}</div>` : ''}
<form method="post" action="/signup"><label>الاسم</label><input name="name" required><label>اسم المستخدم (حروف أو أرقام إنجليزي بدون مسافات)</label><input name="username" autocomplete="username" required pattern="[A-Za-z0-9_]{3,30}"><label>كلمة السر (٦ حروف أو أكتر)</label><input name="password" type="password" autocomplete="new-password" required minlength="6"><button>سجّل</button></form>
<div class="link">عندك حساب؟ <a href="/login">ادخل</a></div></div>`);

async function merchantPage(m) {
  const rows = await rest('GET', 'shipments', { q: 'merchant_id=eq.' + Number(m.id) + '&order=id.desc' });
  const cards = rows.map(r => `<div class="card ship"><div class="row"><b>شحنة ${esc(r.number)}</b>${badge(r.status)}</div>
<div class="row"><span>العميل</span><span>${esc(r.customer)}</span></div><div class="row"><span>التليفون</span><span dir="ltr">${esc(r.phone)}</span></div>
<div class="row"><span>المنطقة</span><span>${esc(r.area)}</span></div><div class="row"><span>المندوب</span><span>${esc(r.courier)}</span></div>
<div class="row"><span>المبلغ عند التسليم</span><span>${esc(r.cod)} جنيه</span></div><div class="row"><span>التاريخ</span><span dir="ltr">${esc(r.date)}</span></div></div>`).join('');
  return page('شحناتي', `<div class="card"><h2>أهلاً ${esc(m.name)}</h2><div>عدد شحناتك: ${rows.length}</div></div>${cards || '<div class="card">مفيش شحنات لسه.</div>'}`, true);
}
async function adminPage(msg) {
  const ms = await rest('GET', 'merchants', { q: 'select=id,name,username&order=id' });
  const names = Object.fromEntries(ms.map(m => [m.id, m.name]));
  const rows = (await rest('GET', 'shipments', { q: 'order=id.desc&limit=100' })).map(r => ({ ...r, mname: names[r.merchant_id] }));
  const opts = ms.map(m => `<option value="${m.id}">${esc(m.name)} (${esc(m.username)})</option>`).join('');
  const list = rows.map(r => `<div class="card ship"><div class="row"><b>${esc(r.number)} - ${esc(r.mname)}</b>${badge(r.status)}</div><div>${esc(r.customer)} | ${esc(r.area)} | ${esc(r.cod)} جنيه</div>
<form method="post" action="/admin/status" style="display:flex;gap:8px;margin-top:8px"><input type="hidden" name="id" value="${r.id}"><select name="status">${STATUSES.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="small">حفظ</button></form></div>`).join('');
  return page('الإدارة', `${msg ? `<div class="ok">${esc(msg)}</div>` : ''}<div class="card"><h2>إضافة شحنة</h2><form method="post" action="/admin/add">
<label>التاجر</label><select name="merchant_id" required>${opts}</select><label>رقم الشحنة</label><input name="number" required><label>اسم العميل</label><input name="customer" required>
<label>التليفون</label><input name="phone" inputmode="tel"><label>المنطقة</label><input name="area"><label>المندوب</label><input name="courier"><label>المبلغ عند التسليم (جنيه)</label><input name="cod" type="number" value="0">
<label>الحالة</label><select name="status">${STATUSES.map(s => `<option>${s}</option>`).join('')}</select><button>إضافة</button></form></div><h2>كل الشحنات</h2>${list}`, true);
}

const handler = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'); const p = url.pathname; const s = await getSession(req);
    if (req.method === 'GET') {
      if (p === '/healthz') return send(res, 200, 'ok');
      if (p === '/signup') return send(res, 200, signupForm());
      if (p === '/login') return send(res, 200, loginForm());
      if (p === '/admin') { if (!s || !s.is_admin) return redirect(res, '/login'); return send(res, 200, await adminPage(url.searchParams.get('m'))); }
      if (p === '/') {
        if (!s) return redirect(res, '/login');
        if (s.is_admin) return redirect(res, '/admin');
        const m = await rest('GET', 'merchants', { q: 'id=eq.' + Number(s.merchant_id), one: true });
        if (!m) return redirect(res, '/login');
        return send(res, 200, await merchantPage(m));
      }
      return send(res, 404, page('غير موجود', '<div class="card">الصفحة مش موجودة.</div>'));
    }
    if (req.method === 'POST') {
      const f = await readForm(req);
      if (p === '/signup') {
        const name = (f.name || '').trim().slice(0, 60), u = (f.username || '').trim().toLowerCase();
        if (!name || !/^[a-z0-9_]{3,30}$/.test(u)) return send(res, 400, signupForm('اسم المستخدم لازم يكون حروف أو أرقام إنجليزي (٣ على الأقل) بدون مسافات.'));
        if ((f.password || '').length < 6) return send(res, 400, signupForm('كلمة السر لازم تكون ٦ حروف أو أكتر.'));
        if (u === ADMIN_USER.toLowerCase() || await rest('GET', 'merchants', { q: 'select=id&username=eq.' + enc(u), one: true })) return send(res, 409, signupForm('اسم المستخدم ده مأخوذ، اختار غيره.'));
        const salt = crypto.randomBytes(16).toString('hex');
        let nm;
        try { nm = await rest('POST', 'merchants', { body: { name, username: u, salt, hash: hashPw(f.password, salt), created: today() }, one: true }); }
        catch (e) { if (e.status === 409) return send(res, 409, signupForm('اسم المستخدم ده مأخوذ، اختار غيره.')); throw e; }
        return redirect(res, '/', { 'Set-Cookie': `sid=${await newSession(nm.id, false)}; ${cookieOpts}` });
      }
      if (p === '/login') {
        const u = (f.username || '').trim().toLowerCase(); const pw = f.password || '';
        if (u === ADMIN_USER.toLowerCase()) {
          const a = Buffer.from(crypto.createHash('sha256').update(pw).digest()), b = Buffer.from(crypto.createHash('sha256').update(ADMIN_PASS).digest());
          if (crypto.timingSafeEqual(a, b)) return redirect(res, '/admin', { 'Set-Cookie': `sid=${await newSession(null, true)}; ${cookieOpts}` });
          return send(res, 401, loginForm('اسم المستخدم أو كلمة السر غلط.'));
        }
        const m = await rest('GET', 'merchants', { q: 'username=eq.' + enc(u), one: true });
        if (!m || !crypto.timingSafeEqual(Buffer.from(hashPw(pw, m.salt), 'hex'), Buffer.from(m.hash, 'hex'))) return send(res, 401, loginForm('اسم المستخدم أو كلمة السر غلط.'));
        return redirect(res, '/', { 'Set-Cookie': `sid=${await newSession(m.id, false)}; ${cookieOpts}` });
      }
      if (p === '/logout') { if (s) await rest('DELETE', 'sessions', { q: 'token=eq.' + s.token }); return redirect(res, '/login', { 'Set-Cookie': 'sid=; Path=/; Max-Age=0' }); }
      if (p === '/admin/add' || p === '/admin/status') {
        if (!s || !s.is_admin) return redirect(res, '/login');
        if (p === '/admin/add') {
          if (!(await rest('GET', 'merchants', { q: 'select=id&id=eq.' + (Number(f.merchant_id) || 0), one: true }))) return redirect(res, '/admin?m=' + encodeURIComponent('التاجر مش موجود'));
          const st = STATUSES.includes(f.status) ? f.status : STATUSES[0];
          await rest('POST', 'shipments', { body: { merchant_id: Number(f.merchant_id), number: f.number, customer: f.customer, phone: f.phone || '', area: f.area || '', courier: f.courier || '', cod: Number(f.cod) || 0, status: st, date: today() } });
          return redirect(res, '/admin?m=' + encodeURIComponent('تمت إضافة الشحنة'));
        }
        if (STATUSES.includes(f.status)) await rest('PATCH', 'shipments', { q: 'id=eq.' + (Number(f.id) || 0), body: { status: f.status } });
        return redirect(res, '/admin?m=' + encodeURIComponent('تم تحديث الحالة'));
      }
    }
    send(res, 404, page('غير موجود', '<div class="card">مش موجود.</div>'));
  } catch (e) { console.error(e); send(res, 500, page('خطأ', '<div class="card">حصل خطأ، جرّب تاني.</div>')); }
};
module.exports = handler;
if (require.main === module) http.createServer(handler).listen(PORT, () => console.log('Cheetah portal on ' + PORT));
