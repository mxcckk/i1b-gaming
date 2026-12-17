'use client';

import { useEffect, useState } from 'react';
import { useApp } from './AppContext';
import type { MessageKey } from '@/lib/i18n';
import type { FeedItem, FeedStatus, Kind, Lang } from '@/lib/types';

const KIND_KEYS: Record<Kind, MessageKey> = {
  news: 'kind.news',
  project: 'kind.project',
  event: 'kind.event',
  tournament: 'kind.tournament',
};

const STATUS_KEYS: Record<FeedStatus, MessageKey> = {
  live: 'status.live',
  soon: 'status.soon',
  ended: 'status.ended',
};

function itemTitle(item: FeedItem, lang: Lang): string {
  return lang === 'en' && item.titleEn ? item.titleEn : item.title;
}

function itemDesc(item: FeedItem, lang: Lang): string {
  return lang === 'en' && item.descEn ? item.descEn : item.desc;
}

export default function DashboardView() {
  const { t, lang, user, feed, navigate, showToast } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('drawer-open', drawerOpen);
    return () => document.documentElement.classList.remove('drawer-open');
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  if (!user) return null;

  const news = feed.filter((item) => item.kind === 'news' || item.kind === 'project').slice(0, 3);
  const drawerItems = feed
    .filter((item) => item.kind !== 'news' && item.status !== 'ended')
    .sort((a, b) => {
      const order: Record<string, number> = { live: 0, soon: 1 };
      return (order[a.status] ?? 2) - (order[b.status] ?? 2) || (b.ts || 0) - (a.ts || 0);
    });
  const hasLive = drawerItems.some((item) => item.status === 'live');

  async function copyDiscord() {
    const text = '.mxcckk';
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(area);
        area.select();
        const copied = document.execCommand('copy');
        area.remove();
        if (!copied) throw new Error('copy failed');
      }
      showToast(t('common.copied'));
    } catch {
      showToast(t('common.copyFailed'));
    }
  }

  return (
    <>
      <section className="hero">
        <div className="hero-copy" data-stagger>
          <p className="greeting" data-reveal="">
            {t('dash.greeting')}
            {user.name}.
          </p>
          <h1 data-reveal="">{t('dash.h1')}</h1>
          <p className="lead" data-reveal="">
            {t('dash.lead')}
          </p>
          <div className="hero-actions" data-reveal="">
            <a
              className="btn"
              href="#/dashboard"
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                navigate('dashboard', 'novinky');
              }}
            >
              {t('nav.news')}
            </a>
            <a
              className="btn btn-secondary"
              href="#/dashboard"
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                navigate('dashboard', 'kontakt');
              }}
            >
              {t('nav.contact')}
            </a>
          </div>
        </div>

        <div className="hero-panel" data-reveal="">
          <div className="glass news">
            <h2 className="news-head">{t('dash.latest')}</h2>
            <div data-stagger>
              {news.length === 0 && (
                <>
                  <article className="news-item" data-reveal="">
                    <span className="badge new">{t('kind.news')}</span>
                    <h3>{t('dash.newsTitle')}</h3>
                    <p>{t('dash.newsText')}</p>
                  </article>
                  <article className="news-item" data-reveal="">
                    <span className="badge project">{t('kind.project')}</span>
                    <h3>{t('dash.projTitle')}</h3>
                    <p>{t('dash.projText')}</p>
                  </article>
                </>
              )}
              {news.map((item) => (
                <article className="news-item" data-reveal="" key={item.id}>
                  <span className={`badge ${item.kind === 'project' ? 'project' : 'new'}`}>
                    {t(KIND_KEYS[item.kind])}
                  </span>
                  <h3>{itemTitle(item, lang)}</h3>
                  {itemDesc(item, lang) && <p>{itemDesc(item, lang)}</p>}
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="novinky">
        <h2 data-reveal="">{t('dash.sectionNews')}</h2>
        {user.role === 'admin' && (
          <p className="admin-bar" data-reveal="">
            <span>{t('dash.adminBar')}</span>{' '}
            <a
              href="#/admin"
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                navigate('admin');
              }}
            >
              {t('dash.adminLink')}
            </a>
          </p>
        )}
        <div className="bento" data-stagger>
          <article className="card span-2 tall" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text')}</p>
            <a
              className="more"
              href="#/dashboard"
              onClick={(event) => event.preventDefault()}
            >
              {t('card.more')}
            </a>
          </article>
          <article className="card span-2 dark" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text')}</p>
          </article>
          <article className="card" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text2')}</p>
          </article>
          <article className="card" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text2')}</p>
          </article>
          <article className="card span-2" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text')}</p>
            <a
              className="more"
              href="#/dashboard"
              onClick={(event) => event.preventDefault()}
            >
              {t('card.more')}
            </a>
          </article>
          <article className="card" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text2')}</p>
          </article>
          <article className="card" data-reveal="">
            <h3>{t('card.title')}</h3>
            <p>{t('card.text2')}</p>
          </article>
        </div>
      </section>

      <section className="section" id="kontakt" style={{ paddingTop: 0 }}>
        <h2 data-reveal="">{t('nav.contact')}</h2>
        <div className="contact-card" data-reveal="">
          <div className="contact-row">
            <span className="contact-label">Discord / Nick</span>
            <button
              className="copy-btn"
              type="button"
              onClick={() => void copyDiscord()}
              aria-label={t('contact.copyAria')}
            >
              <span>.mxcckk</span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="12" height="12" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
              </svg>
            </button>
          </div>
          <div className="contact-row">
            <span className="contact-label">E-mail</span>
            <a href="mailto:nlmadmax@gmail.com">nlmadmax@gmail.com</a>
          </div>
          <div className="contact-row">
            <span className="contact-label">{t('contact.phone')}</span>
            <span>{t('contact.phoneText')}</span>
          </div>
        </div>
      </section>

      <button
        className={`pull-tab${hasLive ? ' has-live' : ''}`}
        id="drawerTab"
        type="button"
        aria-controls="drawer"
        aria-expanded={drawerOpen}
        onClick={() => setDrawerOpen(true)}
      >
        <span>{t('drawer.title')}</span>
        <i className="live-dot" aria-hidden="true" />
      </button>
      <div
        className={`drawer-overlay${drawerOpen ? ' open' : ''}`}
        id="drawerOverlay"
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        className={`drawer${drawerOpen ? ' open' : ''}`}
        id="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawerTitle"
        aria-hidden={!drawerOpen}
        inert={drawerOpen ? undefined : true}
      >
        <div className="drawer-head">
          <h2 id="drawerTitle">{t('drawer.title')}</h2>
          <button
            className="icon-btn"
            id="drawerClose"
            type="button"
            aria-label={t('drawer.close')}
            onClick={() => setDrawerOpen(false)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="drawer-list" id="drawerList">
          {drawerItems.length === 0 && <p className="drawer-empty">{t('drawer.empty')}</p>}
          {drawerItems.map((item) => (
            <article className="drawer-item" key={item.id}>
              <div className="badges">
                <span className={`badge ${item.status}`}>{t(STATUS_KEYS[item.status] || 'status.live')}</span>
                <span className="badge kind">{t(KIND_KEYS[item.kind] || 'kind.event')}</span>
              </div>
              <h3>{itemTitle(item, lang)}</h3>
              {itemDesc(item, lang) && <p>{itemDesc(item, lang)}</p>}
            </article>
          ))}
        </div>
      </aside>
    </>
  );
}
