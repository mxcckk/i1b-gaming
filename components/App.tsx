'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import AuthViews from './AuthViews';
import { AppContext, type AppContextValue, type Prefs, type View } from './AppContext';
import Shell from './Shell';
import { translate, type MessageKey } from '@/lib/i18n';
import type { FeedItem, Lang, Palette, ThemeMode, User, Zoom } from '@/lib/types';

const DEFAULT_PREFS: Prefs = {
  mode: 'light',
  palette: 'default',
  zoom: 100,
  compact: false,
  anim: true,
  sound: true,
  lang: 'cs',
};

const STORAGE_KEYS: Record<keyof Prefs, string> = {
  mode: 'theme',
  palette: 'palette',
  zoom: 'zoom',
  compact: 'compact',
  anim: 'anim',
  sound: 'sound',
  lang: 'lang',
};

const TITLE_KEYS: Record<View, MessageKey> = {
  login: 'title.login',
  register: 'title.register',
  dashboard: 'title.dash',
  admin: 'title.admin',
  settings: 'title.settings',
  collaborators: 'title.collab',
};

const LOGIN_ERRORS: Record<string, MessageKey> = {
  state: 'login.err.state',
  approval: 'login.err.approval',
  token: 'login.err.token',
  config: 'login.err.config',
};

const VIEWS: View[] = ['login', 'register', 'dashboard', 'admin', 'settings', 'collaborators'];

function readHash(): View {
  const match = window.location.hash.match(/^#\/([a-z]+)/);
  const candidate = match ? (match[1] as View) : 'dashboard';
  return VIEWS.includes(candidate) ? candidate : 'dashboard';
}

function readPrefs(): Prefs {
  function get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  const mode = get('theme');
  const palette = get('palette');
  const zoom = parseInt(get('zoom') || '', 10);
  const lang = get('lang');
  return {
    mode: mode === 'dark' || mode === 'auto' ? (mode as ThemeMode) : 'light',
    palette: ['neon', 'blurple', 'sunset', 'emerald'].includes(palette || '')
      ? (palette as Palette)
      : 'default',
    zoom: [90, 100, 110, 120].includes(zoom) ? (zoom as Zoom) : 100,
    compact: get('compact') === 'on',
    anim: get('anim') !== 'off',
    sound: get('sound') !== 'off',
    lang: lang === 'en' ? 'en' : 'cs',
  };
}

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [systemDark, setSystemDark] = useState(false);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [toast, setToast] = useState('');
  const [loginError, setLoginError] = useState<MessageKey | null>(null);

  const toastTimer = useRef<number | undefined>(undefined);
  const audioRef = useRef<AudioContext | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const playHonk = useCallback(
    (force = false): boolean => {
      if (!force && !prefs.sound) return false;
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return false;
      try {
        if (!audioRef.current) audioRef.current = new AudioCtor();
        const ctx = audioRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        const t = ctx.currentTime;

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, t);
        master.gain.exponentialRampToValueAtTime(0.55, t + 0.012);
        master.gain.setValueAtTime(0.55, t + 0.1);
        master.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 2400;
        lowpass.Q.value = 3;

        (
          [
            ['square', 1],
            ['sawtooth', 1.007],
            ['triangle', 2],
          ] as const
        ).forEach(([type, ratio], index) => {
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          oscillator.type = type;
          oscillator.frequency.setValueAtTime(300 * ratio, t);
          oscillator.frequency.exponentialRampToValueAtTime(610 * ratio, t + 0.045);
          oscillator.frequency.linearRampToValueAtTime(560 * ratio, t + 0.21);
          gain.gain.value = index === 2 ? 0.18 : 0.5;
          oscillator.connect(gain);
          gain.connect(lowpass);
          oscillator.start(t);
          oscillator.stop(t + 0.25);
        });

        lowpass.connect(master);
        master.connect(ctx.destination);
        return true;
      } catch {
        return false;
      }
    },
    [prefs.sound],
  );

  const setPref = useCallback(
    <K extends keyof Prefs>(key: K, value: Prefs[K]) => {
      setPrefs((previous) => ({ ...previous, [key]: value }));
      try {
        const raw = key === 'compact' || key === 'anim' || key === 'sound' ? (value ? 'on' : 'off') : String(value);
        localStorage.setItem(STORAGE_KEYS[key], raw);
      } catch {
        // The UI still works if localStorage is blocked.
      }
      if (key === 'sound' && value === true) playHonk(true);
    },
    [playHonk],
  );

  const resetPrefs = useCallback(() => {
    try {
      Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore blocked storage.
    }
    setPrefs(DEFAULT_PREFS);
    showToast(translate('cs', 'set.restored'));
  }, [showToast]);

  const refreshFeed = useCallback(async () => {
    try {
      const response = await fetch('/api/feed', { cache: 'no-store' });
      if (response.status === 401) {
        setUser(null);
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as { feed?: FeedItem[] };
      if (Array.isArray(data.feed)) setFeed(data.feed);
    } catch {
      // Keep the currently shown feed.
    }
  }, []);

  const navigate = useCallback((next: View, section?: string) => {
    const target = '#/' + next;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      setView(next);
    }
    if (section) {
      window.setTimeout(() => {
        document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('logout failed');
    } catch {
      showToast(translate(prefs.lang, 'error.generic'));
      return;
    }
    setUser(null);
    setFeed([]);
    setLoginError(null);
    window.history.replaceState(null, '', '/#/login');
    setView('login');
    window.scrollTo({ top: 0 });
  }, [prefs.lang, showToast]);

  const refreshSession = useCallback(async () => {
    try {
      const response = await fetch('/api/memehub-me', { cache: 'no-store' });
      if (!response.ok) {
        setUser(null);
        return;
      }
      const data = (await response.json()) as { user?: User };
      setUser(data.user && typeof data.user.email === 'string' ? data.user : null);
    } catch {
      setUser(null);
    }
  }, []);

  /* Restore client preferences and handle browser/system state. */
  useEffect(() => {
    setPrefs(readPrefs());
    const query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const update = () => setSystemDark(!!(query && query.matches));
    update();
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  /* Session comes only from the server-side HttpOnly cookie. */
  useEffect(() => {
    let cancelled = false;
    fetch('/api/memehub-me', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return null;
        const data = (await response.json()) as { user?: User };
        return data.user && typeof data.user.email === 'string' ? data.user : null;
      })
      .then((nextUser) => {
        if (cancelled) return;
        setUser(nextUser);
        setAuthReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorCode = params.get('err');
    if (errorCode) {
      setLoginError(LOGIN_ERRORS[errorCode] || 'login.err.token');
      window.history.replaceState(null, '', '/#/login');
      setView('login');
    } else {
      setView(readHash());
    }

    const onHashChange = () => {
      setView(readHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (user) {
      void refreshFeed();
    } else {
      setFeed([]);
    }
  }, [user, refreshFeed]);

  const isAuthView = view === 'login' || view === 'register';
  const effectiveView: View = !user
    ? view === 'register'
      ? 'register'
      : 'login'
    : isAuthView
      ? 'dashboard'
      : view === 'admin' && user.role !== 'admin'
        ? 'dashboard'
        : view;

  /* Keep the canonical hash in sync with the effective screen. */
  useEffect(() => {
    if (!authReady) return;
    const target = '#/' + effectiveView;
    if (window.location.hash !== target) {
      window.history.replaceState(null, '', '/' + target);
    }
    setView((current) => (current === effectiveView ? current : effectiveView));
  }, [authReady, effectiveView]);

  /* Apply visual preferences to the document root. */
  useEffect(() => {
    const root = document.documentElement;
    const dark = prefs.mode === 'dark' || (prefs.mode === 'auto' && systemDark);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (prefs.palette === 'default') root.removeAttribute('data-palette');
    else root.setAttribute('data-palette', prefs.palette);
    root.style.setProperty('--zoom', String(prefs.zoom / 100));
    root.classList.toggle('compact', prefs.compact);
    root.classList.toggle('anim-on', prefs.anim);
    root.classList.toggle('is-admin', user?.role === 'admin');
    root.setAttribute('lang', prefs.lang);
  }, [prefs, systemDark, user]);

  /* Reveal-on-scroll animation without re-rendering the DOM. */
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    document.querySelectorAll<HTMLElement>('[data-stagger]').forEach((parent) => {
      Array.from(parent.children).forEach((child, index) => {
        if (child.hasAttribute('data-reveal')) {
          (child as HTMLElement).style.setProperty('--d', `${(index % 4) * 90}ms`);
        }
      });
    });

    if (!prefs.anim || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    nodes.forEach((node) => node.classList.remove('is-visible'));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [prefs.anim, prefs.lang, effectiveView, authReady, user, feed]);

  const t = (key: MessageKey) => translate(prefs.lang, key);

  const toggleTheme = (point?: { x: number; y: number }) => {
    const dark = prefs.mode === 'dark' || (prefs.mode === 'auto' && systemDark);
    const next = dark ? 'light' : 'dark';
    const commit = () => {
      flushSync(() => setPref('mode', next));
    };

    if (!prefs.anim) {
      commit();
      return;
    }

    const x = point?.x ?? window.innerWidth / 2;
    const y = point?.y ?? window.innerHeight / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const from = `circle(0px at ${x}px ${y}px)`;
    const to = `circle(${radius}px at ${x}px ${y}px)`;
    const duration = 750;
    const easing = 'cubic-bezier(.16, 1, .3, 1)';

    const startViewTransition = (
      document as Document & {
        startViewTransition?: (callback: () => void) => { ready: Promise<void> };
      }
    ).startViewTransition;

    if (typeof startViewTransition === 'function') {
      const transition = startViewTransition.call(document, commit);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            { clipPath: [from, to] },
            { duration, easing, pseudoElement: '::view-transition-new(root)' },
          );
        })
        .catch(() => {});
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'sploosh';
    overlay.style.background = next === 'dark' ? '#000000' : '#ffffff';
    overlay.style.clipPath = from;
    document.body.appendChild(overlay);
    const animation = overlay.animate(
      { clipPath: [from, to] },
      { duration, easing, fill: 'forwards' },
    );
    animation.onfinish = () => {
      commit();
      overlay.remove();
    };
  };

  const contextValue: AppContextValue = {
    view: effectiveView,
    lang: prefs.lang,
    t,
    prefs,
    setPref,
    resetPrefs,
    toggleTheme,
    showToast,
    honk: () => playHonk(false),
    user,
    feed,
    refreshFeed,
    navigate,
    logout,
    refreshSession,
    loginError,
  };

  return (
    <AppContext.Provider value={contextValue}>
      <title>{translate(prefs.lang, TITLE_KEYS[effectiveView])}</title>
      {!authReady ? (
        <div className="loading-screen">
          <span>{t('admin.loading')}</span>
        </div>
      ) : user ? (
        <Shell>
          {effectiveView === 'dashboard' && <DashboardView />}
          {effectiveView === 'admin' && <AdminView />}
          {effectiveView === 'settings' && <SettingsView />}
          {effectiveView === 'collaborators' && <CollaboratorsView />}
        </Shell>
      ) : (
        <AuthViews view={effectiveView === 'register' ? 'register' : 'login'} />
      )}
      <div className={`toast${toast ? ' show' : ''}`} id="toast" role="status" aria-live="polite">
        {toast}
      </div>
    </AppContext.Provider>
  );
}

import DashboardView from './DashboardView';
import AdminView from './AdminView';
import SettingsView from './SettingsView';
import CollaboratorsView from './CollaboratorsView';
