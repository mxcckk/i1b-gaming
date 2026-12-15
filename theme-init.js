(function () {
  var root = document.documentElement;
  var theme = 'light';
  var anim = true;
  var zoom = '1';
  try {
    theme = localStorage.getItem('siteTheme') || localStorage.getItem('theme') || theme;
    anim = localStorage.getItem('anim') !== 'off';
    zoom = localStorage.getItem('siteZoom') || '1';
  } catch (e) {}
  root.setAttribute('data-theme', theme);
  root.style.setProperty('--zoom-level', zoom);
  if (anim) root.classList.add('anim-on');
  setTimeout(function () { if (!window.__i1bReady) root.classList.remove('anim-on'); }, 3000);
})();
