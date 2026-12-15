/* Spouští se v <head> PŘED vykreslením stránky, aby neproblikl špatný režim.
   Načte uložený režim (light/dark) a stav animací (on/off). */
(function () {
  var root = document.documentElement;
  var theme = 'light';   /* ← výchozí režim. Pro automatiku podle systému: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' */
  var anim = true;
  try {
    theme = localStorage.getItem('theme') || theme;
    anim = localStorage.getItem('anim') !== 'off';
  } catch (e) {}
  root.setAttribute('data-theme', theme);
  if (anim) root.classList.add('anim-on');
  /* Pojistka: kdyby se script.js nenačetl, obsah se nikdy nezůstane skrytý */
  setTimeout(function () { if (!window.__i1bReady) root.classList.remove('anim-on'); }, 3000);
})();
