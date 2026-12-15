/* Spouští se v <head> PŘED vykreslením stránky, aby nic neproblikávalo.
   Načte z localStorage: režim (light/dark/auto), barevný motiv, měřítko,
   kompaktní režim, jazyk, stav animací a roli přihlášeného uživatele. */
(function () {
  var root = document.documentElement;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* Režim: light | dark | auto (podle systému) */
  var mode = get('theme') || 'light';   /* ← výchozí režim */
  var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');

  /* Barevný motiv: default | neon | blurple | sunset | emerald */
  var palette = get('palette') || 'default';
  if (palette !== 'default') root.setAttribute('data-palette', palette);

  /* Měřítko zobrazení (90 / 100 / 110 / 120 %) */
  var zoom = parseInt(get('zoom'), 10);
  if ([90, 100, 110, 120].indexOf(zoom) === -1) zoom = 100;
  root.style.setProperty('--zoom', String(zoom / 100));

  if (get('compact') === 'on') root.classList.add('compact');
  if (get('anim') !== 'off') root.classList.add('anim-on');

  /* Jazyk rozhraní: cs | en */
  var lang = get('lang') === 'en' ? 'en' : 'cs';
  root.setAttribute('lang', lang);

  /* Role admin – hned, aby se prvky .admin-only neukázaly běžnému uživateli ani na okamžik */
  try {
    var u = JSON.parse(get('currentUser') || 'null');
    if (u && u.role === 'admin') root.classList.add('is-admin');
  } catch (e) {}

  /* Pojistka: kdyby se script.js nenačetl, obsah nikdy nezůstane skrytý */
  setTimeout(function () { if (!window.__i1bReady) root.classList.remove('anim-on'); }, 3000);
})();
