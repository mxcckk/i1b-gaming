const { unpack, cookie } = require('./_lib');
module.exports = (req, res) => {
  const s = unpack(cookie(req, 'mh_session'));
  res.setHeader('Set-Cookie', 'mh_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
  res.setHeader('Cache-Control', 'no-store');
  if (!s || s.exp < Date.now()) return res.status(401).json({ error: 'no session' });
  res.json({ jmeno: s.jmeno, email: s.email, role: s.role });
};
