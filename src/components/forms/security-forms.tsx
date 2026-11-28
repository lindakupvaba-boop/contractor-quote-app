'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { api, toast } from '../client-utils';
import { useI18n } from '../i18n';
import { Notice, Spinner } from '../ui';

export function PasswordForm() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api('/api/account/password', 'POST', { current: f.get('current'), next: f.get('next') });
      toast(t.settings.passwordChanged);
      window.location.assign('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={onSubmit}>
      <h3>{t.settings.changePassword}</h3>
      {error && <Notice tone="danger">{error}</Notice>}
      <input type="text" name="username" autoComplete="username" hidden readOnly />
      <div className="grid-2">
        <div className="field"><label htmlFor="pw-cur">{t.settings.currentPassword}</label><input id="pw-cur" name="current" type="password" className="input" autoComplete="current-password" required /></div>
        <div className="field"><label htmlFor="pw-new">{t.settings.newPassword}</label><input id="pw-new" name="next" type="password" className="input" autoComplete="new-password" minLength={10} required /><span className="hint">{t.settings.passwordHelp}</span></div>
      </div>
      <div><button className="btn" disabled={busy}>{busy && <Spinner />}{t.settings.changePassword}</button></div>
    </form>
  );
}

export function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(body: Record<string, string>) {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ qr?: string; secret?: string }>('/api/account/2fa', 'POST', body);
      if (res.qr && res.secret) setSetup({ qr: res.qr, secret: res.secret });
      else {
        setSetup(null);
        setCode('');
        toast(t.common.saved);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <h3 className="row"><ShieldCheck width={18} aria-hidden />{t.settings.twoFactor}</h3>
        <span className={`badge ${enabled ? 'badge-ok' : 'badge-warn'}`}>{enabled ? t.settings.twoFactorOn : t.settings.twoFactorOff}</span>
      </div>
      <p className="small muted">{t.settings.twoFactorHelp}</p>
      {error && <Notice tone="danger">{error}</Notice>}
      {setup && (
        <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR" width={180} height={180} style={{ borderRadius: 8, background: '#fff', padding: 6 }} />
          <div className="stack-sm" style={{ flex: 1, minWidth: 220 }}>
            <p className="small">{t.settings.scanQr}</p>
            <p className="small muted">{t.settings.manualKey}: <span className="mono" style={{ wordBreak: 'break-all' }}>{setup.secret}</span></p>
          </div>
        </div>
      )}
      {(setup || enabled) && (
        <div className="field" style={{ maxWidth: 220 }}>
          <label htmlFor="totp">{t.auth.code}</label>
          <input id="totp" className="input mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </div>
      )}
      <div className="row">
        {!enabled && !setup && <button className="btn" onClick={() => call({ action: 'setup' })} disabled={busy}>{busy && <Spinner />}{t.settings.enable2fa}</button>}
        {setup && <button className="btn btn-primary" onClick={() => call({ action: 'enable', code })} disabled={busy || code.length !== 6}>{busy && <Spinner />}{t.auth.verify}</button>}
        {enabled && <button className="btn btn-danger" onClick={() => call({ action: 'disable', code })} disabled={busy || code.length !== 6}>{busy && <Spinner />}{t.settings.disable2fa}</button>}
      </div>
    </div>
  );
}
