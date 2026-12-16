/* =========================================================
   i1b-gaming – společný skript (všechny stránky)
   Obsahuje: konfiguraci Firebase + Cloud Firestore, účty a role,
   překlady, dark/light + motivy + měřítko, panel „Právě probíhá“,
   Admin Panel, Nastavení, zvuk loga (Web Audio), animace.
   ========================================================= */

var FIREBASE_ENABLED = true;

const firebaseConfig = {
  apiKey: "AIzaSyBkz0q4t1JczWm1GA374Dyj510gs-i-L50",
  authDomain: "i1g-web.firebaseapp.com",
  projectId: "i1g-web",
  storageBucket: "i1g-web.firebasestorage.app",
  messagingSenderId: "732012094374",
  appId: "1:732012094374:web:4a7d5bf120f126c7366567",
  measurementId: "G-N23C4YRK6V"
};

/* E-maily, které po přihlášení přes Firebase dostanou roli admin (ostatní = user nebo role z Firestore) */
var FIREBASE_ADMIN_EMAILS = ["admin@i1b.cz", "nlmadmax@gmail.com"];

var FIREBASE_SDK_VERSION = "10.14.1";

/* =========================================================
   VÝCHOZÍ DATA (zobrazí se všem + lze je v Admin Panelu skrýt)
   ========================================================= */
var DEFAULT_USERS = [
  { jmeno: "Admin", email: "admin@i1b.cz", heslo: "admin123", role: "admin" },
  { jmeno: "Test",  email: "test@i1b.cz",  heslo: "test123",  role: "user"  }
];

/* Výchozí položky panelu „Právě probíhá“ a karty „Nejnovější“.
   kind: news | project | event | tournament      status: live | soon | ended */
var DEFAULT_FEED = [
  { id: "d1", kind: "event", status: "live", ts: 4,
    title: "Herní večer", titleEn: "Game night",
    desc: "Každý pátek od 20:00 na Discordu.", descEn: "Every Friday from 8 PM on Discord." },
  { id: "d2", kind: "tournament", status: "soon", ts: 3,
    title: "Komunitní turnaj", titleEn: "Community tournament",
    desc: "Registrace brzy – sleduj novinky.", descEn: "Registration opens soon – stay tuned." },
  { id: "d3", kind: "project", status: "live", ts: 2,
    title: "Vývoj webu i1b-gaming", titleEn: "i1b-gaming website development",
    desc: "Motivy, nastavení a Admin Panel jsou venku.", descEn: "Themes, settings and the Admin Panel are live." },
  { id: "d4", kind: "news", status: "live", ts: 1,
    title: "Nové logo I1G", titleEn: "New I1G logo",
    desc: "Klikni na logo v liště a poslechni si to.", descEn: "Click the logo in the top bar and have a listen." }
];

(function () {
  'use strict';
  var root = document.documentElement;
  var body = document.body;

  /* ---------- Pomocné funkce ---------- */
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) {}
    return null;
  }
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function lang() { return root.getAttribute('lang') === 'en' ? 'en' : 'cs'; }
  function L(cs, en) { return lang() === 'en' ? en : cs; }
  function uid() { return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function isStaticAdmin(email) {
    return FIREBASE_ADMIN_EMAILS.some(function (e) { return String(e).toLowerCase() === String(email || '').toLowerCase(); });
  }

  var toast = document.getElementById('toast'), toastTimer;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }

  /* ---------- 0) Překlady CZ / EN (slovník je v i18n.js) ---------- */
  var i18nCache = new WeakMap();
  function dict() { return (window.I1B_I18N && window.I1B_I18N.en) || {}; }
  function applyI18n() {
    var en = lang() === 'en', d = dict();
    document.querySelectorAll('[data-i18n]').forEach(function (n) {
      var c = i18nCache.get(n) || {};
      if (c.text === undefined) { c.text = n.textContent; i18nCache.set(n, c); }
      var key = n.getAttribute('data-i18n');
      n.textContent = (en && d[key] !== undefined) ? d[key] : c.text;
    });
    document.querySelectorAll('[data-i18n-attr]').forEach(function (n) {
      var c = i18nCache.get(n) || {}; c.attrs = c.attrs || {}; i18nCache.set(n, c);
      n.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var p = pair.split(':'); var attr = p[0].trim(), key = (p[1] || '').trim();
        if (!attr || !key) return;
        if (c.attrs[attr] === undefined) c.attrs[attr] = n.getAttribute(attr);
        n.setAttribute(attr, (en && d[key] !== undefined) ? d[key] : c.attrs[attr]);
      });
    });
  }

  /* ---------- 1) Účty a role (lokální fallback) ---------- */
  function getUsers() {
    var u = readJSON('i1b_users', null);
    return (u && u.length) ? u : JSON.parse(JSON.stringify(DEFAULT_USERS));
  }
  function saveUsers(list) { writeJSON('i1b_users', list); }

  function localLogin(id, pass) {
    var zadane = String(id || '').trim().toLowerCase();
    var nalezen = getUsers().filter(function (u) {
      return (u.jmeno.toLowerCase() === zadane || u.email.toLowerCase() === zadane) && u.heslo === pass;
    })[0];
    if (!nalezen) return Promise.reject({ code: 'local/bad-credentials' });
    return Promise.resolve({ jmeno: nalezen.jmeno, email: nalezen.email, role: nalezen.role });
  }

  /* ---------- 1b) Firebase Authentication + Cloud Firestore ---------- */
  function fbReady() {
    return FIREBASE_ENABLED === true && String(firebaseConfig.apiKey).indexOf('VLOZ') === -1;
  }
  var fbPromise = null;
  function fbLoad() {
    if (!fbPromise) {
      var base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_SDK_VERSION + '/';
      fbPromise = Promise.all([
        import(base + 'firebase-app.js'),
        import(base + 'firebase-auth.js'),
        import(base + 'firebase-firestore.js')
      ]).then(function (m) {
        var app = m[0].initializeApp(firebaseConfig);
        return {
          appMod: m[0],
          auth: m[1].getAuth(app),
          a: m[1],
          db: m[2].getFirestore(app),
          fs: m[2]
        };
      });
    }
    return fbPromise;
  }

  /* Synchronizace uživatelského profilu a role ve Firestore (kolekce users/{uid}) */
  function syncFirebaseUserDoc(f, u, customName) {
    var email = u.email || '';
    var name = customName || u.displayName || email.split('@')[0];
    var userRef = f.fs.doc(f.db, 'users', u.uid);

    return f.fs.getDoc(userRef).then(function (snap) {
      var role = isStaticAdmin(email) ? 'admin' : 'user';
      if (snap.exists()) {
        var data = snap.data() || {};
        if (!isStaticAdmin(email) && data.role) role = data.role;
        if (data.jmeno && !customName) name = data.jmeno;
        if (data.role !== role || data.email !== email) {
          f.fs.setDoc(userRef, { jmeno: name, email: email, role: role }, { merge: true }).catch(function () {});
        }
        return { uid: u.uid, jmeno: name, email: email, role: role };
      }

      /* Zkontroluje, zda admin účet předem nevytvořil v Admin Panelu podle e-mailu */
      return f.fs.getDocs(f.fs.collection(f.db, 'users')).then(function (allSnap) {
        var preDocId = null;
        allSnap.forEach(function (d) {
          var row = d.data() || {};
          if (String(row.email || '').toLowerCase() === email.toLowerCase() && d.id !== u.uid) {
            if (!isStaticAdmin(email) && row.role) role = row.role;
            if (row.jmeno && !customName) name = row.jmeno;
            preDocId = d.id;
          }
        });
        return f.fs.setDoc(userRef, { jmeno: name, email: email, role: role }).then(function () {
          if (preDocId) f.fs.deleteDoc(f.fs.doc(f.db, 'users', preDocId)).catch(function () {});
          return { uid: u.uid, jmeno: name, email: email, role: role };
        });
      }).catch(function () {
        return f.fs.setDoc(userRef, { jmeno: name, email: email, role: role }).catch(function () {}).then(function () {
          return { uid: u.uid, jmeno: name, email: email, role: role };
        });
      });
    }).catch(function () {
      return { uid: u.uid, jmeno: name, email: email, role: isStaticAdmin(email) ? 'admin' : 'user' };
    });
  }

  function authErrorText(err) {
    var c = (err && err.code) || '';
    if (c === 'local/bad-credentials' || c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found')
      return L('Nesprávné jméno nebo heslo.', 'Incorrect name or password.');
    if (c === 'auth/invalid-email') return L('Zadej platný e-mail.', 'Please enter a valid e-mail.');
    if (c === 'auth/email-already-in-use') return L('Tento e-mail už je zaregistrovaný.', 'This e-mail is already registered.');
    if (c === 'auth/weak-password') return L('Heslo musí mít alespoň 6 znaků.', 'The password must be at least 6 characters.');
    if (c === 'auth/too-many-requests') return L('Příliš mnoho pokusů, zkus to později.', 'Too many attempts, try again later.');
    if (c === 'auth/network-request-failed') return L('Chyba sítě, zkontroluj připojení.', 'Network error, check your connection.');
    return L('Přihlášení se nepodařilo.', 'Sign-in failed.') + (c ? ' (' + c + ')' : '');
  }

  var auth = {
    firebase: fbReady,
    errorText: authErrorText,
    login: function (id, pass) {
      if (!fbReady()) return localLogin(id, pass);
      return fbLoad().then(function (f) {
        return f.a.signInWithEmailAndPassword(f.auth, String(id).trim(), pass).then(function (cred) {
          return syncFirebaseUserDoc(f, cred.user);
        });
      });
    },
    register: function (name, nick, email, pass) {
      return fbLoad().then(function (f) {
        var displayName = nick || name;
        return f.a.createUserWithEmailAndPassword(f.auth, String(email).trim(), pass).then(function (cred) {
          return f.a.updateProfile(cred.user, { displayName: displayName }).then(function () {
            return syncFirebaseUserDoc(f, cred.user, displayName);
          });
        });
      });
    },
    logout: function () {
      if (!fbReady()) return Promise.resolve();
      return fbLoad().then(function (f) { return f.a.signOut(f.auth); }).catch(function () {});
    },
    saveSession: function (u) { writeJSON('currentUser', { uid: u.uid || '', jmeno: u.jmeno, email: u.email, role: u.role }); }
  };

  /* ---------- 1c) Přihlášený uživatel, ochrana stránek, role ---------- */
  var user = readJSON('currentUser', null);

  if (body.hasAttribute('data-protected') && !user) {
    window.location.replace('index.html');
    return;
  }
  if (user && !fbReady()) {
    var rec = getUsers().filter(function (u) { return String(u.email).toLowerCase() === String(user.email).toLowerCase(); })[0];
    if (rec && rec.role !== user.role) { user.role = rec.role; writeJSON('currentUser', user); }
  }
  root.classList.toggle('is-admin', !!(user && user.role === 'admin'));

  if (body.hasAttribute('data-admin-page') && !(user && user.role === 'admin')) {
    window.location.replace('dashboard.html');
    return;
  }

  var logout = document.getElementById('logout');
  if (logout) logout.addEventListener('click', function () {
    auth.logout().then(function () {
      try { localStorage.removeItem('currentUser'); localStorage.removeItem('i1b_email'); } catch (e) {}
      window.location.href = 'index.html';
    });
  });

  /* ---------- 2) Zvuk loga: FNAF 1 „honk“ přes Web Audio API (bez MP3) ---------- */
  var audioCtx = null;
  function honk() {
    if (store('sound') === 'off') return false;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t = audioCtx.currentTime;

      var master = audioCtx.createGain();
      master.gain.setValueAtTime(0.0001, t);
      master.gain.exponentialRampToValueAtTime(0.55, t + 0.012);
      master.gain.setValueAtTime(0.55, t + 0.1);
      master.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);

      var lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 3;

      [['square', 1], ['sawtooth', 1.007], ['triangle', 2]].forEach(function (cfg, i) {
        var o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = cfg[0];
        o.frequency.setValueAtTime(300 * cfg[1], t);
        o.frequency.exponentialRampToValueAtTime(610 * cfg[1], t + 0.045);
        o.frequency.linearRampToValueAtTime(560 * cfg[1], t + 0.21);
        g.gain.value = i === 2 ? 0.18 : 0.5;
        o.connect(g); g.connect(lp);
        o.start(t); o.stop(t + 0.25);
      });
      lp.connect(master); master.connect(audioCtx.destination);
      return true;
    } catch (e) { return false; }
  }

  document.querySelectorAll('[data-honk]').forEach(function (n) {
    n.addEventListener('click', function (e) {
      var played = honk();
      var href = n.tagName === 'A' ? n.getAttribute('href') : null;
      if (!href || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      var here = /dashboard\.html$/.test(location.pathname) && href === 'dashboard.html';
      if (here) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (played) { e.preventDefault(); setTimeout(function () { window.location.href = href; }, 260); }
    });
  });

  /* ---------- 3) Dark / Light / Auto + sploosh animace ---------- */
  var themeBtn = document.getElementById('themeToggle');
  var BG = { light: '#ffffff', dark: '#000000' };
  var darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'dark' ? L('Přepnout na světlý režim', 'Switch to light mode') : L('Přepnout na tmavý režim', 'Switch to dark mode'));
  }
  function setMode(mode) {
    store('theme', mode);
    applyTheme(mode === 'auto' ? (darkMQ && darkMQ.matches ? 'dark' : 'light') : mode);
  }
  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener('change', function () {
    if (store('theme') === 'auto') { applyTheme(darkMQ.matches ? 'dark' : 'light'); syncSettingsUI(); }
  });

  if (themeBtn) themeBtn.addEventListener('click', function (e) {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    var rect = themeBtn.getBoundingClientRect();
    var x = e.detail === 0 ? rect.left + rect.width / 2 : e.clientX;
    var y = e.detail === 0 ? rect.top + rect.height / 2 : e.clientY;
    var r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    var from = 'circle(0px at ' + x + 'px ' + y + 'px)';
    var to = 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)';
    var opts = { duration: 750, easing: 'cubic-bezier(.16, 1, .3, 1)' };
    function commit() { setMode(next); syncSettingsUI(); }

    if (!root.classList.contains('anim-on')) { commit(); return; }

    if (document.startViewTransition) {
      var vt = document.startViewTransition(commit);
      vt.ready.then(function () {
        root.animate({ clipPath: [from, to] }, { duration: opts.duration, easing: opts.easing, pseudoElement: '::view-transition-new(root)' });
      }).catch(function () {});
    } else {
      var ov = document.createElement('div');
      ov.className = 'sploosh';
      ov.style.background = BG[next];
      ov.style.clipPath = from;
      document.body.appendChild(ov);
      var a = ov.animate({ clipPath: [from, to] }, { duration: opts.duration, easing: opts.easing, fill: 'forwards' });
      a.onfinish = function () { commit(); ov.remove(); };
    }
  });

  /* ---------- 4) Motivy, měřítko, kompaktní režim, zvuky, jazyk ---------- */
  var PALETTES = ['default', 'neon', 'blurple', 'sunset', 'emerald'];
  function setPalette(p) {
    if (PALETTES.indexOf(p) === -1) p = 'default';
    if (p === 'default') root.removeAttribute('data-palette'); else root.setAttribute('data-palette', p);
    store('palette', p);
  }
  function setZoom(pct) {
    pct = parseInt(pct, 10);
    if ([90, 100, 110, 120].indexOf(pct) === -1) pct = 100;
    root.style.setProperty('--zoom', String(pct / 100));
    store('zoom', String(pct));
  }
  function setCompact(on) { root.classList.toggle('compact', on); store('compact', on ? 'on' : 'off'); }
  function setSound(on) { store('sound', on ? 'on' : 'off'); if (on) honk(); }
  function setLang(l) {
    l = l === 'en' ? 'en' : 'cs';
    store('lang', l); root.setAttribute('lang', l);
    applyI18n(); refreshDynamic();
    applyTheme(root.getAttribute('data-theme'));
  }

  /* ---------- 5) Scroll animace + přepínač ON/OFF ---------- */
  var items = [];
  var io = null;
  function collectReveal() {
    items = [].slice.call(document.querySelectorAll('[data-reveal]'));
    document.querySelectorAll('[data-stagger]').forEach(function (parent) {
      [].slice.call(parent.children).filter(function (n) { return n.hasAttribute('data-reveal'); })
        .forEach(function (n, i) { n.style.setProperty('--d', (i % 4) * 90 + 'ms'); });
    });
  }
  function startObserving() {
    if (!('IntersectionObserver' in window)) { items.forEach(function (n) { n.classList.add('is-visible'); }); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (n) { io.observe(n); });
  }
  var animBtn = document.getElementById('animToggle');
  function setAnim(on, save) {
    root.classList.toggle('anim-on', on);
    if (save) store('anim', on ? 'on' : 'off');
    if (animBtn) {
      animBtn.setAttribute('aria-pressed', String(on));
      var st = animBtn.querySelector('.state'); if (st) st.textContent = on ? 'ON' : 'OFF';
    }
    if (on) { items.forEach(function (n) { n.classList.remove('is-visible'); }); startObserving(); }
    else { if (io) io.disconnect(); items.forEach(function (n) { n.classList.add('is-visible'); }); }
  }
  if (animBtn) animBtn.addEventListener('click', function () { setAnim(!root.classList.contains('anim-on'), true); syncSettingsUI(); });

  /* ---------- 6) Globální feed novinek / událostí (Firestore + výchozí) ---------- */
  var KIND = { news: ['Novinka', 'News'], project: ['Projekt', 'Project'], event: ['Událost', 'Event'], tournament: ['Turnaj', 'Tournament'] };
  var STATUS = { live: ['Probíhá', 'Live'], soon: ['Brzy', 'Soon'], ended: ['Ukončeno', 'Ended'] };

  var remoteFeed = [];
  var remoteHidden = [];
  var remoteUsers = [];

  function getFeed() {
    var hidden = fbReady() ? remoteHidden : readJSON('i1b_feed_hidden', []);
    var custom = fbReady() ? remoteFeed : readJSON('i1b_feed', []);
    return custom.concat(DEFAULT_FEED).filter(function (i) { return hidden.indexOf(i.id) === -1; })
      .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  }
  function pick(item, f) { return (lang() === 'en' && item[f + 'En']) ? item[f + 'En'] : (item[f] || ''); }
  function badge(cls, pair) { return el('span', 'badge ' + cls, L(pair[0], pair[1])); }

  var heroNews = document.getElementById('heroNews');
  function renderHero() {
    if (!heroNews) return;
    var list = getFeed().filter(function (i) { return i.kind === 'news' || i.kind === 'project'; }).slice(0, 3);
    if (!list.length) return;
    heroNews.textContent = '';
    list.forEach(function (i) {
      var a = el('article', 'news-item');
      a.setAttribute('data-reveal', '');
      a.appendChild(el('span', 'badge ' + (i.kind === 'project' ? 'project' : 'new'), L(KIND[i.kind][0], KIND[i.kind][1])));
      a.appendChild(el('h3', null, pick(i, 'title')));
      if (pick(i, 'desc')) a.appendChild(el('p', null, pick(i, 'desc')));
      heroNews.appendChild(a);
    });
    collectReveal();
    if (root.classList.contains('anim-on')) startObserving();
    else items.forEach(function (n) { n.classList.add('is-visible'); });
  }

  var drawer = document.getElementById('drawer'), drawerTab = document.getElementById('drawerTab');
  var drawerOverlay = document.getElementById('drawerOverlay'), drawerList = document.getElementById('drawerList');
  function renderDrawer() {
    if (!drawerList) return;
    var order = { live: 0, soon: 1 };
    var list = getFeed().filter(function (i) { return i.kind !== 'news' && i.status !== 'ended'; })
      .sort(function (a, b) { return (order[a.status] - order[b.status]) || ((b.ts || 0) - (a.ts || 0)); });
    drawerList.textContent = '';
    if (!list.length) drawerList.appendChild(el('p', 'drawer-empty', L('Právě teď se nic neděje.', 'Nothing is happening right now.')));
    list.forEach(function (i) {
      var a = el('article', 'drawer-item');
      var b = el('div', 'badges');
      b.appendChild(badge(i.status, STATUS[i.status] || STATUS.live));
      b.appendChild(badge('kind', KIND[i.kind] || KIND.event));
      a.appendChild(b);
      a.appendChild(el('h3', null, pick(i, 'title')));
      if (pick(i, 'desc')) a.appendChild(el('p', null, pick(i, 'desc')));
      drawerList.appendChild(a);
    });
    if (drawerTab) drawerTab.classList.toggle('has-live', list.some(function (i) { return i.status === 'live'; }));
  }

  function setDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle('open', open);
    drawerOverlay.classList.toggle('open', open);
    drawerTab.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
    if ('inert' in drawer) drawer.inert = !open;
    root.classList.toggle('drawer-open', open);
    if (open) document.getElementById('drawerClose').focus(); else if (document.activeElement && drawer.contains(document.activeElement)) drawerTab.focus();
  }
  if (drawer) {
    setDrawer(false);
    drawerTab.addEventListener('click', function () { setDrawer(true); });
    drawerOverlay.addEventListener('click', function () { setDrawer(false); });
    document.getElementById('drawerClose').addEventListener('click', function () { setDrawer(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) setDrawer(false); });
  }

  var greeting = document.getElementById('greeting');
  function renderGreeting() {
    if (greeting && user && user.jmeno) greeting.textContent = L('Vítej zpět, ', 'Welcome back, ') + user.jmeno + '.';
  }

  window.addEventListener('storage', function (e) {
    if (e.key && e.key.indexOf('i1b_feed') === 0) { renderDrawer(); renderHero(); }
  });

  function refreshDynamic() { renderGreeting(); renderHero(); renderDrawer(); if (window.__renderAdmin) window.__renderAdmin(); }

  /* ---------- 6b) Živé napojení na Cloud Firestore ---------- */
  if (fbReady()) {
    fbLoad().then(function (f) {
      /* 1) Živá synchronizace panelu „Právě probíhá“ a novinek pro všechny návštěvníky */
      f.fs.onSnapshot(f.fs.collection(f.db, 'feed'), function (snap) {
        var list = [], hidden = [];
        snap.forEach(function (d) {
          var data = d.data() || {};
          if (data.hiddenId) {
            hidden.push(data.hiddenId);
          } else {
            data.id = d.id;
            data._custom = true;
            list.push(data);
          }
        });
        remoteFeed = list;
        remoteHidden = hidden;
        refreshDynamic();
      }, function (err) {
        console.warn('Firestore feed read error:', err);
      });

      /* 2) Sledování přihlášení + živá synchronizace rolí a uživatelů */
      f.a.onAuthStateChanged(f.auth, function (fbU) {
        if (!fbU) return;
        syncFirebaseUserDoc(f, fbU).then(function (synced) {
          if (user && (user.role !== synced.role || user.jmeno !== synced.jmeno || !user.uid)) {
            user = synced;
            auth.saveSession(user);
            root.classList.toggle('is-admin', user.role === 'admin');
            renderGreeting();
          }
        });

        if (body.hasAttribute('data-admin-page')) {
          f.fs.onSnapshot(f.fs.collection(f.db, 'users'), function (snap) {
            var uList = [];
            snap.forEach(function (d) {
              var data = d.data() || {};
              uList.push({
                id: d.id,
                jmeno: data.jmeno || (data.email ? data.email.split('@')[0] : 'Uživatel'),
                email: data.email || '',
                role: data.role || 'user'
              });
            });
            remoteUsers = uList;
            if (window.__renderAdmin) window.__renderAdmin();
          }, function (err) {
            console.warn('Firestore users read error:', err);
          });
        }
      });
    }).catch(function (err) {
      console.warn('Firebase init error:', err);
    });
  }

  /* ---------- 7) Kopírování kontaktu do schránky ---------- */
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
      copyText(btn.getAttribute('data-copy')).then(function () { showToast(L('Zkopírováno do schránky', 'Copied to clipboard')); })
        .catch(function () { showToast(L('Kopírování se nepodařilo', 'Copy failed')); });
    });
  });

  /* ---------- 8) Stránka Nastavení ---------- */
  var settingsPage = document.querySelector('[data-settings-page]');
  function currentSetting(key) {
    if (key === 'mode') return store('theme') || 'light';
    if (key === 'palette') return store('palette') || 'default';
    if (key === 'lang') return lang();
    if (key === 'zoom') return String(parseInt(store('zoom'), 10) || 100);
    if (key === 'anim') return root.classList.contains('anim-on');
    if (key === 'compact') return root.classList.contains('compact');
    if (key === 'sound') return store('sound') !== 'off';
    return null;
  }
  function syncSettingsUI() {
    if (!settingsPage) return;
    document.querySelectorAll('[data-setting]').forEach(function (g) {
      var key = g.getAttribute('data-setting'), cur = currentSetting(key);
      if (g.classList.contains('switch')) { g.setAttribute('aria-checked', String(!!cur)); return; }
      g.querySelectorAll('[role="radio"]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-value') === String(cur))); });
    });
  }
  function applySetting(key, val) {
    if (key === 'mode') setMode(val);
    else if (key === 'palette') setPalette(val);
    else if (key === 'lang') setLang(val);
    else if (key === 'zoom') setZoom(val);
    else if (key === 'anim') setAnim(val, true);
    else if (key === 'compact') setCompact(val);
    else if (key === 'sound') setSound(val);
    syncSettingsUI();
    showToast(L('Uloženo', 'Saved'));
  }
  if (settingsPage) {
    document.querySelectorAll('[data-setting]').forEach(function (g) {
      var key = g.getAttribute('data-setting');
      if (g.classList.contains('switch')) {
        g.addEventListener('click', function () { applySetting(key, !currentSetting(key)); });
      } else {
        g.querySelectorAll('[role="radio"]').forEach(function (b) {
          b.addEventListener('click', function () { applySetting(key, b.getAttribute('data-value')); });
        });
      }
    });
    var who = document.getElementById('whoami');
    if (who && user) who.textContent = user.jmeno + ' · ' + (user.role === 'admin' ? 'admin' : 'user');

    var resetBtn = document.getElementById('resetSettings'), resetTimer;
    resetBtn.addEventListener('click', function () {
      if (!resetBtn.getAttribute('data-armed')) {
        resetBtn.setAttribute('data-armed', '1');
        resetBtn.textContent = L('Klikni znovu pro potvrzení', 'Click again to confirm');
        resetTimer = setTimeout(function () { resetBtn.removeAttribute('data-armed'); resetBtn.textContent = L('Obnovit výchozí', 'Reset to defaults'); }, 3500);
        return;
      }
      clearTimeout(resetTimer);
      ['theme', 'palette', 'zoom', 'compact', 'anim', 'sound', 'lang'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      setMode('light'); setPalette('default'); setZoom(100); setCompact(false); setAnim(true, false); store('sound', 'on'); setLang('cs');
      resetBtn.removeAttribute('data-armed'); resetBtn.textContent = L('Obnovit výchozí', 'Reset to defaults');
      syncSettingsUI(); showToast(L('Nastavení obnoveno', 'Settings restored'));
    });
    syncSettingsUI();
  }

  /* ---------- 9) Admin Panel (globální zápis do Firestore + lokální fallback) ---------- */
  if (body.hasAttribute('data-admin-page')) {
    var $ = function (id) { return document.getElementById(id); };

    var renderFeedAdmin = function () {
      var box = $('feedList'); box.textContent = '';
      var hidden = fbReady() ? remoteHidden : readJSON('i1b_feed_hidden', []);
      var custom = fbReady() ? remoteFeed : readJSON('i1b_feed', []);
      var all = getFeed();
      if (!all.length) box.appendChild(el('p', 'empty', L('Zatím žádné položky.', 'No items yet.')));
      all.forEach(function (i) {
        var isCustom = custom.some(function (l) { return l.id === i.id; });
        var row = el('div', 'arow');
        var main = el('div', 'arow-main');
        var b = el('div', 'badges');
        b.appendChild(badge('kind', KIND[i.kind] || KIND.event));
        b.appendChild(badge(i.status, STATUS[i.status] || STATUS.live));
        if (!isCustom) b.appendChild(el('span', 'badge ended', L('výchozí (v kódu)', 'default (in code)')));
        main.appendChild(b);
        main.appendChild(el('h4', null, i.title));
        if (i.desc) main.appendChild(el('p', null, i.desc));
        row.appendChild(main);

        var tools = el('div', 'arow-tools');
        if (isCustom) {
          var sel = el('select', 'sel sel-s');
          sel.setAttribute('aria-label', L('Stav', 'Status'));
          Object.keys(STATUS).forEach(function (k) {
            var o = el('option', null, L(STATUS[k][0], STATUS[k][1])); o.value = k; if (k === i.status) o.selected = true; sel.appendChild(o);
          });
          sel.addEventListener('change', function () {
            if (fbReady()) {
              fbLoad().then(function (f) {
                return f.fs.updateDoc(f.fs.doc(f.db, 'feed', i.id), { status: sel.value });
              }).then(function () { showToast(L('Uloženo globálně', 'Saved globally')); })
                .catch(function (err) { showToast(L('Chyba zápisu: ', 'Write error: ') + (err.code || err.message)); });
            } else {
              var arr = readJSON('i1b_feed', []);
              arr.forEach(function (x) { if (x.id === i.id) x.status = sel.value; });
              writeJSON('i1b_feed', arr); renderFeedAdmin(); showToast(L('Uloženo', 'Saved'));
            }
          });
          tools.appendChild(sel);
        }
        var del = el('button', 'btn btn-small btn-danger', isCustom ? L('Smazat', 'Delete') : L('Skrýt', 'Hide'));
        del.type = 'button';
        del.addEventListener('click', function () {
          if (fbReady()) {
            fbLoad().then(function (f) {
              if (isCustom) return f.fs.deleteDoc(f.fs.doc(f.db, 'feed', i.id));
              return f.fs.setDoc(f.fs.doc(f.db, 'feed', 'hide_' + i.id), { hiddenId: i.id });
            }).then(function () { showToast(L('Odstraněno pro všechny', 'Removed for everyone')); })
              .catch(function (err) { showToast(L('Chyba: ', 'Error: ') + (err.code || err.message)); });
          } else {
            if (isCustom) writeJSON('i1b_feed', readJSON('i1b_feed', []).filter(function (x) { return x.id !== i.id; }));
            else { hidden.push(i.id); writeJSON('i1b_feed_hidden', hidden); }
            renderFeedAdmin(); showToast(L('Odstraněno', 'Removed'));
          }
        });
        tools.appendChild(del);
        row.appendChild(tools);
        box.appendChild(row);
      });
      var restore = $('feedRestore');
      if (restore) restore.style.display = hidden.length ? '' : 'none';
    };

    $('feedForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = $('afTitle').value.trim();
      if (!title) { $('afTitle').focus(); return; }
      var item = {
        ts: Date.now(),
        kind: $('afKind').value,
        status: $('afStatus').value,
        title: title,
        titleEn: $('afTitleEn').value.trim(),
        desc: $('afDesc').value.trim(),
        descEn: $('afDescEn').value.trim()
      };
      if (fbReady()) {
        fbLoad().then(function (f) {
          return f.fs.addDoc(f.fs.collection(f.db, 'feed'), item);
        }).then(function () {
          e.target.reset();
          showToast(L('Zveřejněno pro všechny návštěvníky', 'Published for all visitors'));
        }).catch(function (err) {
          showToast(L('Chyba ukládání: ', 'Save error: ') + (err.code || err.message));
        });
      } else {
        item.id = uid();
        var arr = readJSON('i1b_feed', []);
        arr.push(item);
        writeJSON('i1b_feed', arr);
        e.target.reset(); renderFeedAdmin();
        showToast(L('Přidáno – hned je vidět na dashboardu', 'Added – visible on the dashboard right away'));
      }
    });

    $('feedRestore').addEventListener('click', function () {
      if (fbReady()) {
        fbLoad().then(function (f) {
          return Promise.all(remoteHidden.map(function (hid) {
            return f.fs.deleteDoc(f.fs.doc(f.db, 'feed', 'hide_' + hid));
          }));
        }).then(function () { showToast(L('Výchozí položky obnoveny', 'Default items restored')); });
      } else {
        writeJSON('i1b_feed_hidden', []); renderFeedAdmin();
      }
    });

    var renderUsersAdmin = function () {
      var box = $('userList'); box.textContent = '';
      var users = fbReady() ? remoteUsers : getUsers();
      if (!users.length) {
        box.appendChild(el('p', 'empty', L('Načítám uživatele z databáze…', 'Loading users from database…')));
        return;
      }
      users.forEach(function (u, idx) {
        var me = user && String(u.email).toLowerCase() === String(user.email).toLowerCase();
        var row = el('div', 'arow');
        var main = el('div', 'arow-main');
        main.appendChild(el('h4', null, u.jmeno + (me ? L(' (ty)', ' (you)') : '')));
        main.appendChild(el('p', null, u.email));
        row.appendChild(main);
        var tools = el('div', 'arow-tools');
        var sel = el('select', 'sel sel-s');
        sel.setAttribute('aria-label', L('Role', 'Role'));
        ['user', 'admin'].forEach(function (r) { var o = el('option', null, r); o.value = r; if (r === u.role) o.selected = true; sel.appendChild(o); });
        sel.addEventListener('change', function () {
          if (me) { sel.value = u.role; showToast(L('Nemůžeš změnit roli sám sobě.', 'You cannot change your own role.')); return; }
          if (fbReady()) {
            fbLoad().then(function (f) {
              return f.fs.updateDoc(f.fs.doc(f.db, 'users', u.id), { role: sel.value });
            }).then(function () { showToast(L('Role změněna globálně', 'Role updated globally')); })
              .catch(function (err) { sel.value = u.role; showToast(L('Chyba: ', 'Error: ') + (err.code || err.message)); });
          } else {
            var list = getUsers();
            list[idx].role = sel.value; saveUsers(list); renderUsersAdmin(); showToast(L('Role změněna', 'Role changed'));
          }
        });
        tools.appendChild(sel);
        var del = el('button', 'btn btn-small btn-danger', L('Smazat', 'Delete'));
        del.type = 'button';
        del.addEventListener('click', function () {
          if (me) { showToast(L('Nemůžeš smazat sám sebe.', 'You cannot delete yourself.')); return; }
          if (fbReady()) {
            fbLoad().then(function (f) {
              return f.fs.deleteDoc(f.fs.doc(f.db, 'users', u.id));
            }).then(function () { showToast(L('Účet odebrán z databáze', 'Account removed from database')); })
              .catch(function (err) { showToast(L('Chyba: ', 'Error: ') + (err.code || err.message)); });
          } else {
            var list = getUsers(); list.splice(idx, 1); saveUsers(list); renderUsersAdmin(); showToast(L('Účet smazán', 'Account deleted'));
          }
        });
        tools.appendChild(del);
        row.appendChild(tools);
        box.appendChild(row);
      });
    };

    $('userForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('auName').value.trim(), email = $('auEmail').value.trim(), pass = $('auPass').value, role = $('auRole').value;
      if (!name || !email) return;

      if (fbReady()) {
        fbLoad().then(function (f) {
          if (pass && pass.length >= 6) {
            /* Vytvoří účet přímo ve Firebase Auth přes dočasnou instanci, aby neodhlásil admina */
            var secApp = f.appMod.initializeApp(firebaseConfig, 'sec_' + Date.now());
            var secAuth = f.a.getAuth(secApp);
            return f.a.createUserWithEmailAndPassword(secAuth, email, pass).then(function (cred) {
              return f.a.updateProfile(cred.user, { displayName: name }).then(function () {
                return f.fs.setDoc(f.fs.doc(f.db, 'users', cred.user.uid), { jmeno: name, email: email, role: role });
              });
            }).finally(function () {
              f.appMod.deleteApp(secApp).catch(function () {});
            });
          } else {
            return f.fs.addDoc(f.fs.collection(f.db, 'users'), { jmeno: name, email: email, role: role });
          }
        }).then(function () {
          e.target.reset();
          showToast(L('Účet přidán do Firebase', 'Account added to Firebase'));
        }).catch(function (err) {
          showToast(authErrorText(err));
        });
      } else {
        var list = getUsers();
        if (list.some(function (u) { return u.email.toLowerCase() === email.toLowerCase(); })) {
          showToast(L('Tento e-mail už existuje.', 'This e-mail already exists.'));
          return;
        }
        list.push({ id: uid(), jmeno: name, email: email, heslo: pass || 'heslo123', role: role });
        saveUsers(list);
        e.target.reset();
        renderUsersAdmin();
        showToast(L('Účet přidán', 'Account added'));
      }
    });

    window.__renderAdmin = function () { renderFeedAdmin(); renderUsersAdmin(); };
  }

  /* ---------- 10) Spuštění při načtení stránky ---------- */
  applyI18n();
  refreshDynamic();
  collectReveal();
  setAnim(root.classList.contains('anim-on'), false);

  window.I1B = { auth: auth, honk: honk };
  window.__i1bReady = true;
})();
