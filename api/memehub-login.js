const crypto = require('crypto');
const { pack, redirectUri } = require('./_lib');
module.exports = (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', `mh_state=${pack({ state, exp: Date.now() + 600000 })}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`);
  const q = new URLSearchParams({ client_id: process.env.MEMEHUB_CLIENT_ID, redirect_uri: redirectUri(), state });
  res.redirect(302, 'https://i1bspsei.vercel.app/oauth/authorize?' + q);
};
