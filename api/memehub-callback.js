const { pack, unpack, cookie, redirectUri } = require('./_lib');
module.exports = async (req, res) => {
  const { code, state } = req.query;
  const saved = unpack(cookie(req, 'mh_state'));
  const clear = 'mh_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0';
  if (!code || !saved || saved.exp < Date.now() || saved.state !== state) {
    res.setHeader('Set-Cookie', clear);
    return res.redirect(302, '/index.html?err=state');
  }
  try {
    const r = await fetch('https://i1bspsei.vercel.app/api/v1/oauth/token', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: process.env.MEMEHUB_CLIENT_ID, client_secret: process.env.MEMEHUB_CLIENT_SECRET, code, redirect_uri: redirectUri() }),
    });
    if (!r.ok) throw new Error(r.status);
    const u = await r.json();
    const admins = (process.env.ADMIN_SUBS || '').split(',').map(s => s.trim()).filter(Boolean);
    const session = { sub: u.sub, jmeno: u.displayName || u.username || 'MemeHub uživatel',
      email: u.email || (u.sub + '@memehub'), role: admins.includes(u.sub) ? 'admin' : 'user' };
    res.setHeader('Set-Cookie', [clear,
      `mh_session=${pack({ ...session, exp: Date.now() + 60000 })}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=60`]);
    res.redirect(302, '/memehub-done.html');
  } catch (e) {
    res.redirect(302, '/index.html?err=' + (e.message === '403' ? 'approval' : 'token'));
  }
};
