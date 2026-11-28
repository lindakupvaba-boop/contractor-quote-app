'use client';
import { useState } from 'react';
import { api } from '../client-utils';
import { useI18n } from '../i18n';
import { Notice, Spinner } from '../ui';

export function LeadForm() {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const params = new URLSearchParams(window.location.search);
    setState('busy');
    setError(null);
    try {
      await api('/api/leads', 'POST', {
        name: f.get('name'), email: f.get('email'), phone: f.get('phone') || undefined, message: f.get('message') || undefined,
        consent: f.get('consent') === 'on', website: f.get('website') || undefined,
        utmSource: params.get('utm_source') ?? undefined, utmMedium: params.get('utm_medium') ?? undefined,
        utmCampaign: params.get('utm_campaign') ?? undefined, referrer: document.referrer.slice(0, 300) || undefined,
        landing: window.location.pathname + window.location.search.slice(0, 200),
      });
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setState('idle');
    }
  }

  if (state === 'done') return <Notice tone="ok">{t.landing.thanks}</Notice>;
  return (
    <form className="stack" onSubmit={onSubmit}>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid-2">
        <div className="field"><label htmlFor="l-name">{t.landing.name}</label><input id="l-name" name="name" className="input" required minLength={2} autoComplete="name" /></div>
        <div className="field"><label htmlFor="l-phone">{t.landing.phone} <span className="muted">({t.common.optional})</span></label><input id="l-phone" name="phone" className="input" type="tel" autoComplete="tel" /></div>
        <div className="field span-2"><label htmlFor="l-email">E-mail</label><input id="l-email" name="email" className="input" type="email" required autoComplete="email" /></div>
        <div className="field span-2"><label htmlFor="l-msg">{t.landing.message}</label><textarea id="l-msg" name="message" className="textarea" maxLength={2000} /></div>
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden />
      <label className="checkbox"><input type="checkbox" name="consent" required />{t.landing.consent}</label>
      <button className="btn btn-primary" disabled={state === 'busy'}>{state === 'busy' && <Spinner />}{t.landing.send}</button>
    </form>
  );
}
