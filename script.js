/* =========================================================
   i1b-gaming – společný skript (dashboard + collaborators)
   Obsahuje: ochranu stránky + role, dark/light "sploosh",
   přepínač animací, scroll reveal, kopírování kontaktu.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) {}
    return null;
  }

  /* ---------- 1) Přihlášený uživatel, role, odhlášení ---------- */
  var user = null;
  try { user = JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch (e) {}

  if (document.body.hasAttribute('data-protected') && !user) {
    window.location.replace('index.html');
    return;
  }
  if (user && user.role !== 'admin') {
    document.querySelectorAll('.admin-only').forEach(function (el) { el.style.display = 'none'; });
  }
  var greeting = document.getElementById('greeting');
  if (greeting && user && user.jmeno) greeting.textContent = 'Vítej zpět, ' + user.jmeno + '.';

  var logout = document.getElementById('logout');
  if (logout) logout.addEventListener('click', function () {
    try { localStorage.removeItem('currentUser'); localStorage.removeItem('i1b_email'); } catch (e) {}
    window.location.href = 'index.html';
  });

  /* ---------- 2) Dark / Light mód se "sploosh" animací ---------- */
  var themeBtn = document.getElementById('themeToggle');
  var BG = { light: '#ffffff', dark: '#000000' };

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    store('theme', t);
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'dark' ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim');
  }
  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  if (themeBtn) themeBtn.addEventListener('click', function (e) {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    var rect = themeBtn.getBoundingClientRect();
    var x = e.detail === 0 ? rect.left + rect.width / 2 : e.clientX;   /* e.detail 0 = ovládání klávesnicí */
    var y = e.detail === 0 ? rect.top + rect.height / 2 : e.clientY;
    var r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    var from = 'circle(0px at ' + x + 'px ' + y + 'px)';
    var to = 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)';
    var opts = { duration: 750, easing: 'cubic-bezier(.16, 1, .3, 1)' };

    if (reduceMotion) { applyTheme(next); return; }

    if (document.startViewTransition) {
      /* Moderní prohlížeče: View Transitions API */
      var vt = document.startViewTransition(function () { applyTheme(next); });
      vt.ready.then(function () {
        root.animate({ clipPath: [from, to] }, { duration: opts.duration, easing: opts.easing, pseudoElement: '::view-transition-new(root)' });
      }).catch(function () {});
    } else {
      /* Fallback: kruhový clip-path překryv v barvě nového režimu */
      var ov = document.createElement('div');
      ov.className = 'sploosh';
      ov.style.background = BG[next];
      ov.style.clipPath = from;
      document.body.appendChild(ov);
      var a = ov.animate({ clipPath: [from, to] }, { duration: opts.duration, easing: opts.easing, fill: 'forwards' });
      a.onfinish = function () { applyTheme(next); ov.remove(); };
    }
  });

  /* ---------- 3) Scroll animace + přepínač ON/OFF ---------- */
  var items = [].slice.call(document.querySelectorAll('[data-reveal]'));

  /* Stagger: zpoždění podle pořadí uvnitř kontejneru [data-stagger] (max. 4 kroky) */
  document.querySelectorAll('[data-stagger]').forEach(function (parent) {
    [].slice.call(parent.children).filter(function (el) { return el.hasAttribute('data-reveal'); })
      .forEach(function (el, i) { el.style.setProperty('--d', (i % 4) * 90 + 'ms'); });
  });

  var io = null;
  function startObserving() {
    if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-visible'); }); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  var animBtn = document.getElementById('animToggle');
  function setAnim(on, save) {
    root.classList.toggle('anim-on', on);
    if (save) store('anim', on ? 'on' : 'off');
    if (animBtn) {
      animBtn.setAttribute('aria-pressed', String(on));
      var st = animBtn.querySelector('.state'); if (st) st.textContent = on ? 'ON' : 'OFF';
    }
    if (on) { items.forEach(function (el) { el.classList.remove('is-visible'); }); startObserving(); }
    else { if (io) io.disconnect(); items.forEach(function (el) { el.classList.add('is-visible'); }); }
  }
  setAnim(root.classList.contains('anim-on'), false);
  if (animBtn) animBtn.addEventListener('click', function () { setAnim(!root.classList.contains('anim-on'), true); });

  /* ---------- 4) Kopírování kontaktu do schránky ---------- */
  var toast = document.getElementById('toast'), toastTimer;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (err) { reject(err); }
      ta.remove();
    });
  }
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      copyText(btn.getAttribute('data-copy')).then(function () { showToast('Zkopírováno do schránky'); })
        .catch(function () { showToast('Kopírování se nepodařilo'); });
    });
  });

  window.__i1bReady = true;
})();
