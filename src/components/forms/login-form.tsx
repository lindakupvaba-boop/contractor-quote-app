'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, ApiError } from '../client-utils';
import { useI18n } from '../i18n';
import { Notice, Spinner } from '../ui';

export function LoginForm() {
  const { t } = useI18n();
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const message = (err: unknown) => {
    const code = err instanceof ApiError ? err.code : undefined;
    if (code === 'too_many') return t.auth.tooMany;
    if (code === 'disabled') return t.auth.disabled;
    if (code === 'invalid_code') return t.auth.invalidCode;
    if (code === 'expired') return t.auth.expired;
    if (code === 'invalid') return t.auth.invalid;
    if (code === 'verify_email') return t.auth.verifyEmail;
    return err instanceof Error ? err.message : t.common.error;
  };

  async function onPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ twoFactor?: boolean; redirect?: string }>('/api/auth/login', 'POST', {
        email: String(f.get('email') ?? ''),
        password: String(f.get('password') ?? ''),
      });
      if (res.twoFactor) setStep('code');
      else window.location.assign(res.redirect ?? '/app');
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function onCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ redirect: string }>('/api/auth/2fa', 'POST', { code: String(f.get('code') ?? '').replace(/\s/g, '') });
      window.location.assign(res.redirect);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'expired') setStep('password');
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  if (step === 'code') {
    return (
      <form className="stack" onSubmit={onCode} noValidate>
        <div>
          <h1>{t.auth.twoFactor}</h1>
          <p className="muted" style={{ marginTop: 6 }}>{t.auth.twoFactorHelp}</p>
        </div>
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="field">
          <label htmlFor="code">{t.auth.code}</label>
          <input id="code" name="code" className="input mono" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus />
        </div>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy && <Spinner />}{t.auth.verify}</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setStep('password')}>{t.common.back}</button>
      </form>
    );
  }

  return (
    <form className="stack" onSubmit={onPassword}>
      <div>
        <h1>{t.auth.login}</h1>
        <p className="muted" style={{ marginTop: 6 }}>{t.common.tagline}</p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="field">
        <label htmlFor="email">{t.auth.email}</label>
        <input id="email" name="email" type="email" className="input" autoComplete="username" required autoFocus />
      </div>
      <div className="field">
        <div className="row-between">
          <label htmlFor="password" className="label">{t.auth.password}</label>
          <Link href="/forgot-password" className="small">{t.auth.forgot}</Link>
        </div>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
      </div>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy && <Spinner />}{t.auth.loginCta}</button>
      <p className="small muted" style={{ textAlign: 'center' }}>{t.auth.noAccount}</p>
    </form>
  );
}

export function ForgotForm() {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState('busy');
    setError(null);
    try {
      await api('/api/auth/forgot', 'POST', { email: String(new FormData(e.currentTarget).get('email') ?? '') });
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setState('idle');
    }
  }
  return (
    <form className="stack" onSubmit={onSubmit}>
      <div>
        <h1>{t.auth.forgotTitle}</h1>
        <p className="muted" style={{ marginTop: 6 }}>{t.auth.forgotHelp}</p>
      </div>
      {state === 'sent' && <Notice tone="ok">{t.auth.forgotSent}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="field">
        <label htmlFor="email">{t.auth.email}</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      <button className="btn btn-primary btn-block" disabled={state === 'busy'}>{state === 'busy' && <Spinner />}{t.auth.forgotSend}</button>
      <Link href="/login" className="btn btn-ghost btn-block">{t.common.back}</Link>
    </form>
  );
}
