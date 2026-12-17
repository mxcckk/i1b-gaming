'use client';

import type { MouseEvent, ReactNode } from 'react';
import { useApp } from './AppContext';

export default function Shell({ children }: { children: ReactNode }) {
  const { t, user, view, prefs, setPref, toggleTheme, logout, navigate, showToast, honk } =
    useApp();

  if (!user) return null;

  function handleLogo(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    const played = honk();
    if (view === 'dashboard') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (played) window.setTimeout(() => navigate('dashboard'), 260);
    else navigate('dashboard');
  }

  function section(event: MouseEvent<HTMLAnchorElement>, id?: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate('dashboard', id);
  }

  const dark = prefs.mode === 'dark';

  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <a
            className="nav-logo"
            href="#/dashboard"
            onClick={handleLogo}
            aria-label={t('nav.home')}
          >
            <img src="/i1g-logo.png" alt="I1G" width={30} height={30} />
            <span className="nav-logo-text">i1b-gaming</span>
          </a>
          <ul className="nav-links">
            <li>
              <a href="#/dashboard" onClick={(event) => section(event)}>
                {t('nav.overview')}
              </a>
            </li>
            <li>
              <a href="#/dashboard" onClick={(event) => section(event, 'novinky')}>
                {t('nav.news')}
              </a>
            </li>
            <li>
              <a href="#/dashboard" onClick={(event) => section(event, 'kontakt')}>
                {t('nav.contact')}
              </a>
            </li>
          </ul>
          <div className="nav-actions">
            {user.role === 'admin' && (
              <a
                className="pill admin-pill"
                href="#/admin"
                aria-current={view === 'admin' ? 'page' : undefined}
                title={t('nav.admin')}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  navigate('admin');
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span className="label">Admin</span>
              </a>
            )}
            <button
              className="pill anim-pill"
              id="animToggle"
              type="button"
              aria-pressed={prefs.anim}
              title={t('nav.animTitle')}
              onClick={() => {
                setPref('anim', !prefs.anim);
                showToast(t('set.saved'));
              }}
            >
              <span className="label">{t('nav.anim')}</span>
              <span className="state">{prefs.anim ? 'ON' : 'OFF'}</span>
            </button>
            <button
              className="icon-btn"
              id="themeToggle"
              type="button"
              aria-label={t(dark ? 'nav.lightMode' : 'nav.darkMode')}
              title={t('nav.themeTitle')}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const keyboard = event.detail === 0;
                toggleTheme({
                  x: keyboard ? rect.left + rect.width / 2 : event.clientX,
                  y: keyboard ? rect.top + rect.height / 2 : event.clientY,
                });
              }}
            >
              <svg
                className="i-moon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
              <svg
                className="i-sun"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            </button>
            <a
              className="icon-btn"
              href="#/settings"
              aria-current={view === 'settings' ? 'page' : undefined}
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                navigate('settings');
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </a>
            <button className="btn btn-small" id="logout" type="button" onClick={() => void logout()}>
              {t('nav.logout')}
            </button>
          </div>
        </div>
      </header>

      <main id="top">{children}</main>

      <footer className="footer">
        <div className="footer-inner">
          <p className="footer-note">{t('foot.note')}</p>
          <div className="footer-bottom">
            <span>
              © 2026 .mxcck &amp;{' '}
              <a
                className="collab-link"
                href="#/collaborators"
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  navigate('collaborators');
                }}
              >
                {t('foot.collab')}
              </a>
            </span>
            <nav className="footer-links">
              <a href="#/dashboard" onClick={(event) => event.preventDefault()}>
                {t('foot.privacy')}
              </a>
              <a href="#/dashboard" onClick={(event) => event.preventDefault()}>
                {t('foot.terms')}
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
