'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useApp } from './AppContext';
import { DEFAULT_FEED, KINDS, STATUSES } from '@/lib/feed';
import { translate, type MessageKey } from '@/lib/i18n';
import type {
  AdminData,
  FeedItem,
  FeedStatus,
  Kind,
  Role,
} from '@/lib/types';

const ERROR_KEYS: Record<string, MessageKey> = {
  unauthorized: 'error.unauthorized',
  forbidden: 'error.forbidden',
  invalid: 'error.invalid',
  rate: 'error.rate',
  storage: 'error.storage',
  storagefail: 'error.storagefail',
  exists: 'error.exists',
  self: 'error.self',
  notfound: 'error.notfound',
  generic: 'error.generic',
};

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

const EMPTY_FEED_FORM = {
  kind: 'event' as Kind,
  status: 'live' as FeedStatus,
  title: '',
  titleEn: '',
  desc: '',
  descEn: '',
};

const EMPTY_ACCOUNT_FORM = {
  name: '',
  email: '',
  role: 'user' as Role,
};

export default function AdminView() {
  const { t, lang, user, refreshFeed, showToast } = useApp();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedForm, setFeedForm] = useState(EMPTY_FEED_FORM);
  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT_FORM);

  const fail = useCallback(
    (code?: string) => {
      showToast(translate(lang, ERROR_KEYS[code || ''] || 'error.generic'));
    },
    [lang, showToast],
  );

  const loadData = useCallback(async () => {
    try {
      const response = await fetch('/api/admin', { cache: 'no-store' });
      const payload = (await response.json().catch(() => ({}))) as Partial<AdminData> & {
        error?: string;
      };
      if (!response.ok) {
        fail(payload.error);
        return;
      }
      setData({
        feed: Array.isArray(payload.feed) ? payload.feed : [],
        accounts: Array.isArray(payload.accounts) ? payload.accounts : [],
        registrations: Array.isArray(payload.registrations) ? payload.registrations : [],
        storage: payload.storage === 'redis' || payload.storage === 'file' ? payload.storage : 'unavailable',
      });
    } catch {
      fail();
    } finally {
      setLoading(false);
    }
  }, [fail]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!user) return null;

  async function request(
    method: 'POST' | 'PATCH' | 'DELETE',
    payload?: Record<string, unknown>,
    query?: string,
  ): Promise<boolean> {
    setBusy(true);
    try {
      const response = await fetch('/api/admin' + (query ? '?' + query : ''), {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        fail(result.error);
        return false;
      }
      await loadData();
      await refreshFeed();
      return true;
    } catch {
      fail();
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitFeed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await request('POST', { action: 'feed.add', ...feedForm });
    if (ok) {
      setFeedForm(EMPTY_FEED_FORM);
      showToast(translate(lang, 'admin.feedAdded'));
    }
  }

  async function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await request('POST', { action: 'accounts.add', ...accountForm });
    if (ok) {
      setAccountForm(EMPTY_ACCOUNT_FORM);
      showToast(translate(lang, 'admin.accountAdded'));
    }
  }

  async function changeFeedStatus(item: FeedItem, status: FeedStatus) {
    const ok = await request('PATCH', { action: 'feed.status', id: item.id, status });
    if (ok) showToast(translate(lang, 'admin.saved'));
  }

  async function removeFeed(item: FeedItem) {
    const ok = await request('DELETE', undefined, `resource=feed&id=${encodeURIComponent(item.id)}`);
    if (ok) showToast(translate(lang, 'admin.feedRemoved'));
  }

  async function restoreFeed() {
    const ok = await request('POST', { action: 'feed.restore' });
    if (ok) showToast(translate(lang, 'admin.saved'));
  }

  async function changeRole(id: string, role: Role) {
    const ok = await request('PATCH', { action: 'accounts.role', id, role });
    if (ok) showToast(translate(lang, 'admin.roleChanged'));
  }

  async function removeAccount(id: string) {
    const ok = await request('DELETE', undefined, `resource=account&id=${encodeURIComponent(id)}`);
    if (ok) showToast(translate(lang, 'admin.accountDeleted'));
  }

  async function resolveRegistration(id: string, decision: 'approve' | 'dismiss') {
    const ok = await request('POST', { action: 'registrations.resolve', id, decision });
    if (ok) {
      showToast(translate(lang, decision === 'approve' ? 'admin.regApproved' : 'admin.regDismissed'));
    }
  }

  const hiddenCount = data
    ? DEFAULT_FEED.filter((defaultItem) => !data.feed.some((item) => item.id === defaultItem.id)).length
    : 0;
  const registrations = data ? [...data.registrations].sort((a, b) => b.ts - a.ts) : [];

  return (
    <>
      <section className="page-head" data-stagger>
        <h1 data-reveal="">{t('admin.h1')}</h1>
        <p data-reveal="">{t('admin.lead')}</p>
      </section>

      <section className="section" style={{ paddingTop: 32 }}>
        {!data ? (
          <p className="empty">{loading ? t('admin.loading') : t('error.generic')}</p>
        ) : (
          <>
            <p className="notice">
              {t('admin.notice')}
            </p>
            {data.storage === 'unavailable' && (
              <p className="notice">
                {t('admin.storageWarning')}
              </p>
            )}

            {/* Admin panels stay visible without scroll-reveal so fetched
                data can never remain hidden at opacity: 0. */}
            <div className="admin-grid">
              <div className="panel">
                <h2>{t('admin.feedTitle')}</h2>
                <p className="panel-sub">{t('admin.feedSub')}</p>
                <form onSubmit={submitFeed}>
                  <div className="form-grid">
                    <label className="lbl">
                      <span>{t('admin.kind')}</span>
                      <select
                        className="sel"
                        value={feedForm.kind}
                        onChange={(event) =>
                          setFeedForm({ ...feedForm, kind: event.target.value as Kind })
                        }
                      >
                        {KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {t(KIND_KEYS[kind])}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="lbl">
                      <span>{t('admin.status')}</span>
                      <select
                        className="sel"
                        value={feedForm.status}
                        onChange={(event) =>
                          setFeedForm({ ...feedForm, status: event.target.value as FeedStatus })
                        }
                      >
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {t(STATUS_KEYS[status])}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="field">
                      <input
                        type="text"
                        id="afTitle"
                        placeholder=" "
                        required
                        maxLength={120}
                        value={feedForm.title}
                        onChange={(event) => setFeedForm({ ...feedForm, title: event.target.value })}
                      />
                      <label htmlFor="afTitle">{t('admin.titleCs')}</label>
                    </div>
                    <div className="field">
                      <input
                        type="text"
                        id="afTitleEn"
                        placeholder=" "
                        maxLength={120}
                        value={feedForm.titleEn}
                        onChange={(event) => setFeedForm({ ...feedForm, titleEn: event.target.value })}
                      />
                      <label htmlFor="afTitleEn">{t('admin.titleEn')}</label>
                    </div>
                    <div className="field">
                      <input
                        type="text"
                        id="afDesc"
                        placeholder=" "
                        maxLength={500}
                        value={feedForm.desc}
                        onChange={(event) => setFeedForm({ ...feedForm, desc: event.target.value })}
                      />
                      <label htmlFor="afDesc">{t('admin.descCs')}</label>
                    </div>
                    <div className="field">
                      <input
                        type="text"
                        id="afDescEn"
                        placeholder=" "
                        maxLength={500}
                        value={feedForm.descEn}
                        onChange={(event) => setFeedForm({ ...feedForm, descEn: event.target.value })}
                      />
                      <label htmlFor="afDescEn">{t('admin.descEn')}</label>
                    </div>
                    <div className="full">
                      <button className="btn" type="submit" disabled={busy}>
                        {t('admin.add')}
                      </button>
                    </div>
                  </div>
                </form>

                <h3 className="sub-h">{t('admin.current')}</h3>
                <div className="rows">
                  {data.feed.length === 0 && <p className="empty">{t('admin.noFeed')}</p>}
                  {data.feed.map((item) => (
                    <div className="arow" key={item.id}>
                      <div className="arow-main">
                        <div className="badges">
                          <span className="badge kind">{t(KIND_KEYS[item.kind] || 'kind.event')}</span>
                          <span className={`badge ${item.status}`}>
                            {t(STATUS_KEYS[item.status] || 'status.live')}
                          </span>
                          {!item.isLocal && (
                            <span className="badge ended">{t('admin.defaultBadge')}</span>
                          )}
                        </div>
                        <h4>{item.title}</h4>
                        {item.desc && <p>{item.desc}</p>}
                      </div>
                      <div className="arow-tools">
                        {item.isLocal && (
                          <select
                            className="sel sel-s"
                            aria-label={t('admin.status')}
                            value={item.status}
                            disabled={busy}
                            onChange={(event) =>
                              void changeFeedStatus(item, event.target.value as FeedStatus)
                            }
                          >
                            {STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {t(STATUS_KEYS[status])}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          className="btn btn-small btn-danger"
                          type="button"
                          disabled={busy}
                          onClick={() => void removeFeed(item)}
                        >
                          {item.isLocal ? t('admin.delete') : t('admin.hide')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {hiddenCount > 0 && (
                  <p style={{ margin: '14px 0 0' }}>
                    <button
                      className="btn btn-small btn-secondary"
                      type="button"
                      disabled={busy}
                      onClick={() => void restoreFeed()}
                    >
                      {t('admin.restore')}
                    </button>
                  </p>
                )}
              </div>

              <div className="panel">
                <h2>{t('admin.usersTitle')}</h2>
                <p className="panel-sub">{t('admin.usersSub')}</p>
                <div className="rows">
                  {data.accounts.length === 0 && <p className="empty">{t('admin.noUsers')}</p>}
                  {data.accounts.map((account) => {
                    const me = account.email.toLowerCase() === user.email.toLowerCase();
                    return (
                      <div className="arow" key={account.id}>
                        <div className="arow-main">
                          <h4>{account.name + (me ? t('admin.you') : '')}</h4>
                          <p>{account.email}</p>
                        </div>
                        <div className="arow-tools">
                          <select
                            className="sel sel-s"
                            aria-label={t('admin.role')}
                            value={account.role}
                            disabled={busy || me}
                            onChange={(event) =>
                              void changeRole(account.id, event.target.value as Role)
                            }
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                          <button
                            className="btn btn-small btn-danger"
                            type="button"
                            disabled={busy || me}
                            onClick={() => void removeAccount(account.id)}
                          >
                            {t('admin.delete')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <h3 className="sub-h">{t('admin.newUser')}</h3>
                <form onSubmit={submitAccount}>
                  <div className="form-grid">
                    <div className="field">
                      <input
                        type="text"
                        id="auName"
                        placeholder=" "
                        autoComplete="off"
                        required
                        maxLength={80}
                        value={accountForm.name}
                        onChange={(event) =>
                          setAccountForm({ ...accountForm, name: event.target.value })
                        }
                      />
                      <label htmlFor="auName">{t('admin.uName')}</label>
                    </div>
                    <div className="field">
                      <input
                        type="email"
                        id="auEmail"
                        placeholder=" "
                        autoComplete="off"
                        required
                        maxLength={254}
                        value={accountForm.email}
                        onChange={(event) =>
                          setAccountForm({ ...accountForm, email: event.target.value })
                        }
                      />
                      <label htmlFor="auEmail">{t('admin.uEmail')}</label>
                    </div>
                    <label className="lbl">
                      <span>{t('admin.role')}</span>
                      <select
                        className="sel"
                        value={accountForm.role}
                        onChange={(event) =>
                          setAccountForm({ ...accountForm, role: event.target.value as Role })
                        }
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </label>
                    <div className="full">
                      <button className="btn" type="submit" disabled={busy}>
                        {t('admin.addUser')}
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              <div className="panel">
                <h2>{t('admin.regsTitle')}</h2>
                <p className="panel-sub">{t('admin.regsSub')}</p>
                <div className="rows">
                  {registrations.length === 0 && <p className="empty">{t('admin.noRegs')}</p>}
                  {registrations.map((registration) => (
                    <div className="arow" key={registration.id}>
                      <div className="arow-main">
                        <div className="badges">
                          <span className="badge soon">{t('admin.pendingBadge')}</span>
                        </div>
                        <h4>
                          {registration.name} · {registration.nick}
                        </h4>
                        <p>{registration.email}</p>
                        {registration.note && <p className="reg-note">{registration.note}</p>}
                      </div>
                      <div className="arow-tools">
                        <button
                          className="btn btn-small"
                          type="button"
                          disabled={busy}
                          onClick={() => void resolveRegistration(registration.id, 'approve')}
                        >
                          {t('admin.approve')}
                        </button>
                        <button
                          className="btn btn-small btn-danger"
                          type="button"
                          disabled={busy}
                          onClick={() => void resolveRegistration(registration.id, 'dismiss')}
                        >
                          {t('admin.dismiss')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
