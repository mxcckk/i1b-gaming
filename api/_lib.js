const crypto = require('crypto');
const sign = (v) => crypto.createHmac('sha256', process.env.SESSION_SECRET).update(v).digest('base64url');
exports.pack = (obj) => { const p = Buffer.from(JSON.stringify(obj)).toString('base64url'); return p + '.' + sign(p); };
exports.unpack = (s) => {
  if (!s) return null; const [p, sig] = s.split('.');
  if (!p || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) { return null; }
};
exports.cookie = (req, name) => (req.headers.cookie || '').split(';').map(c => c.trim().split('='))
  .filter(c => c[0] === name).map(c => c.slice(1).join('='))[0];
exports.redirectUri = () => process.env.SITE_URL.replace(/\/$/, '') + '/api/memehub-callback';
