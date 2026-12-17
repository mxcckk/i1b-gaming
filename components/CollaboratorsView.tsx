'use client';

import type { MouseEvent } from 'react';
import { useApp } from './AppContext';

export default function CollaboratorsView() {
  const { t, navigate } = useApp();

  function back(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    navigate('dashboard');
  }

  return (
    <>
      <section className="page-head" data-stagger>
        <h1 data-reveal="">{t('collab.h1')}</h1>
        <p data-reveal="">{t('collab.lead')}</p>
      </section>

      <section className="section" style={{ paddingTop: 40 }}>
        <div className="collab-grid" data-stagger>
          <article className="collab-card" data-reveal="">
            <div className="avatar">FS</div>
            <h3>Filip Sklenák</h3>
            <p className="role">{t('collab.role')}</p>
            <p className="thanks">{t('collab.thanksFilip')}</p>
          </article>
          <article className="collab-card" data-reveal="">
            <div className="avatar">JS</div>
            <h3>{t('collab.name')}</h3>
            <p className="role">{t('collab.role')}</p>
            <p className="thanks">{t('collab.thanks')}</p>
          </article>
          <article className="collab-card" data-reveal="">
            <div className="avatar">JS</div>
            <h3>{t('collab.name')}</h3>
            <p className="role">{t('collab.role')}</p>
            <p className="thanks">{t('collab.thanks')}</p>
          </article>
        </div>
        <p style={{ marginTop: 48 }} data-reveal="">
          <a className="btn" href="#/dashboard" onClick={back}>
            {t('collab.back')}
          </a>
        </p>
      </section>
    </>
  );
}
