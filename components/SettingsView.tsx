'use client';

import { useEffect, useRef, useState } from 'react';
import { useApp } from './AppContext';
import type { Lang, Palette, ThemeMode, Zoom } from '@/lib/types';

const MODES: ThemeMode[] = ['light', 'dark', 'auto'];
const PALETTES: Palette[] = ['default', 'neon', 'blurple', 'sunset', 'emerald'];
const ZOOMS: Zoom[] = [90, 100, 110, 120];

const PALETTE_LABELS: Record<Palette, string> = {
  default: 'Default Apple',
  neon: 'Cyber Neon',
  blurple: 'Midnight Blurple',
  sunset: 'Sunset Glow',
  emerald: 'Emerald Matrix',
};

export default function SettingsView() {
  const { t, prefs, setPref, resetPrefs, user, showToast } = useApp();
  const [armed, setArmed] = useState(false);
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    };
  }, []);

  if (!user) return null;

  function save() {
    showToast(t('set.saved'));
  }

  function handleReset() {
    if (!armed) {
      setArmed(true);
      resetTimer.current = window.setTimeout(() => setArmed(false), 3500);
      return;
    }
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    setArmed(false);
    resetPrefs();
  }

  return (
    <>
      <section className="page-head" data-stagger>
        <h1 data-reveal="">{t('set.title')}</h1>
        <p data-reveal="">{t('set.lead')}</p>
      </section>

      <section className="section settings" style={{ paddingTop: 32 }}>
        <h2 className="set-h">{t('set.appearance')}</h2>
        <div className="set-group" data-reveal="">
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.mode')}</div>
              <div className="set-desc">{t('set.modeDesc')}</div>
            </div>
            <div className="seg" role="radiogroup" aria-label={t('set.mode')}>
              {MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={prefs.mode === mode}
                  onClick={() => {
                    setPref('mode', mode);
                    save();
                  }}
                >
                  <span>{t(`set.${mode}` as 'set.light' | 'set.dark' | 'set.auto')}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="set-block">
            <div className="set-title set-block-title">{t('set.theme')}</div>
            <div className="theme-grid" role="radiogroup" aria-label={t('set.theme')}>
              {PALETTES.map((palette) => (
                <button
                  key={palette}
                  type="button"
                  className="theme-card"
                  role="radio"
                  aria-checked={prefs.palette === palette}
                  onClick={() => {
                    setPref('palette', palette);
                    save();
                  }}
                >
                  <span className={`swatch sw-${palette}`} />
                  <span className="tname">{PALETTE_LABELS[palette]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <h2 className="set-h">{t('set.language')}</h2>
        <div className="set-group" data-reveal="">
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.langTitle')}</div>
              <div className="set-desc">{t('set.langDesc')}</div>
            </div>
            <div className="seg" role="radiogroup" aria-label={t('set.langTitle')}>
              {(['cs', 'en'] as Lang[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="radio"
                  aria-checked={prefs.lang === lang}
                  onClick={() => {
                    setPref('lang', lang);
                    showToast(lang === 'en' ? 'Saved' : 'Uloženo');
                  }}
                >
                  <span>{lang === 'cs' ? 'Čeština' : 'English'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <h2 className="set-h">{t('set.display')}</h2>
        <div className="set-group" data-reveal="">
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.zoom')}</div>
              <div className="set-desc">{t('set.zoomDesc')}</div>
            </div>
            <div className="seg" role="radiogroup" aria-label={t('set.zoom')}>
              {ZOOMS.map((zoom) => (
                <button
                  key={zoom}
                  type="button"
                  role="radio"
                  aria-checked={prefs.zoom === zoom}
                  onClick={() => {
                    setPref('zoom', zoom);
                    save();
                  }}
                >
                  <span>{t(`set.z${zoom}` as 'set.z90' | 'set.z100' | 'set.z110' | 'set.z120')}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.compact')}</div>
              <div className="set-desc">{t('set.compactDesc')}</div>
            </div>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={prefs.compact}
              aria-label={t('set.compact')}
              onClick={() => {
                setPref('compact', !prefs.compact);
                save();
              }}
            />
          </div>
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.anim')}</div>
              <div className="set-desc">{t('set.animDesc')}</div>
            </div>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={prefs.anim}
              aria-label={t('set.anim')}
              onClick={() => {
                setPref('anim', !prefs.anim);
                save();
              }}
            />
          </div>
        </div>

        <h2 className="set-h">{t('set.more')}</h2>
        <div className="set-group" data-reveal="">
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.sound')}</div>
              <div className="set-desc">{t('set.soundDesc')}</div>
            </div>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={prefs.sound}
              aria-label={t('set.sound')}
              onClick={() => {
                setPref('sound', !prefs.sound);
                showToast(t('set.saved'));
              }}
            />
          </div>
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.account')}</div>
            </div>
            <span className="set-value">{user.name + ' · ' + user.role}</span>
          </div>
          <div className="set-row">
            <div>
              <div className="set-title">{t('set.reset')}</div>
              <div className="set-desc">{t('set.resetDesc')}</div>
            </div>
            <button className="btn btn-small btn-danger" type="button" onClick={handleReset}>
              {armed ? t('set.resetConfirm') : t('set.resetBtn')}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
