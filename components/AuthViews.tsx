'use client';

import { useState, type FormEvent } from 'react';
import { useApp } from './AppContext';
import type { MessageKey } from '@/lib/i18n';

const REGISTER_ERRORS: Record<string, MessageKey> = {
  invalid: 'error.invalid',
  exists: 'error.exists',
  rate: 'error.rate',
  storage: 'error.storage',
  storagefail: 'error.storagefail',
  forbidden: 'error.forbidden',
  generic: 'error.generic',
};

const LOGIN_ERRORS: Record<string, MessageKey> = {
  invalid: 'login.err.token',
  config: 'login.err.config',
  rate: 'error.rate',
  forbidden: 'error.forbidden',
  generic: 'error.generic',
};

export default function AuthViews({ view }: { view: 'login' | 'register' }) {
  const { t, honk, loginError, refreshSession } = useApp();
  const [form, setForm] = useState({ name: '', email: '', nick: '', note: '' });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [sent, setSent] = useState(false);

  async function submitFirebase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(LOGIN_ERRORS[data.error || ''] || 'error.generic');
        return;
      }
      setLoginEmail('');
      setLoginPassword('');
      await refreshSession();
    } catch {
      setError('error.generic');
    } finally {
      setBusy(false);
    }
  }

  if (view === 'login') {
    return (
      <div className="auth-page">
        <main className="auth-card">
          <img
            className="auth-logo"
            src="/i1g-logo.png"
            alt="I1G"
            width={56}
            height={56}
            onClick={() => honk()}
          />
          <h1>{t('login.h1')}</h1>
          <p className="sub">{t('login.sub')}</p>
          {loginError && (
            <p className="form-error" role="alert">
              {t(loginError)}
            </p>
          )}
          <a className="btn btn-block" href="/api/memehub-login">
            {t('login.memehub')}
          </a>
          <div className="divider">{t('reg.or')}</div>
          <form onSubmit={submitFirebase}>
            <div className="field">
              <input
                type="email"
                id="loginEmail"
                name="email"
                placeholder=" "
                autoComplete="email"
                maxLength={254}
                required
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
              />
              <label htmlFor="loginEmail">{t('login.email')}</label>
            </div>
            <div className="field">
              <input
                type="password"
                id="loginPassword"
                name="password"
                placeholder=" "
                autoComplete="current-password"
                maxLength={128}
                required
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
              />
              <label htmlFor="loginPassword">{t('login.password')}</label>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {t(error)}
              </p>
            )}
            <button type="submit" className="btn btn-block" disabled={busy}>
              {t('login.firebase')}
            </button>
          </form>
          <div className="divider">{t('reg.or')}</div>
          <div className="auth-foot">
            <a href="#/register">{t('login.create')}</a>
          </div>
        </main>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setSent(false);

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(REGISTER_ERRORS[data.error || ''] || 'error.generic');
        return;
      }
      setSent(true);
      setForm({ name: '', email: '', nick: '', note: '' });
    } catch {
      setError('error.generic');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <main className="auth-card wide">
        <img
          className="auth-logo"
          src="/i1g-logo.png"
          alt="I1G"
          width={56}
          height={56}
          onClick={() => honk()}
        />
        <h1>{t('reg.h1')}</h1>
        <p className="sub">{t('reg.sub')}</p>

        <form onSubmit={submit}>
          <div className="field">
            <input
              type="text"
              id="name"
              name="name"
              placeholder=" "
              autoComplete="name"
              maxLength={80}
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <label htmlFor="name">{t('reg.name')}</label>
          </div>
          <div className="field">
            <input
              type="email"
              id="email"
              name="email"
              placeholder=" "
              autoComplete="email"
              maxLength={254}
              required
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
            <label htmlFor="email">{t('reg.email')}</label>
          </div>
          <div className="field">
            <input
              type="text"
              id="nick"
              name="nick"
              placeholder=" "
              autoComplete="username"
              maxLength={40}
              required
              value={form.nick}
              onChange={(event) => setForm({ ...form, nick: event.target.value })}
            />
            <label htmlFor="nick">{t('reg.nick')}</label>
          </div>
          <div className="field">
            <textarea
              id="note"
              name="note"
              placeholder=" "
              maxLength={1000}
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
            />
            <label htmlFor="note">{t('reg.note')}</label>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          {sent && (
            <p className="form-success" role="status">
              {t('reg.sent')}
            </p>
          )}
          <button type="submit" className="btn btn-block" disabled={busy}>
            {t('reg.send')}
          </button>
        </form>

        <div className="divider">{t('reg.or')}</div>
        <div className="auth-foot">
          <a href="#/login">{t('reg.back')}</a>
        </div>
      </main>
    </div>
  );
}
