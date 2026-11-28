'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast } from './client-utils';
import { useI18n } from './i18n';
import { Notice, Spinner } from './ui';

export function AddClientForm() {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'danger' | 'warn'; text: string } | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ inviteSent: boolean }>('/api/admin/clients', 'POST', { name: f.get('name'), email: f.get('email'), locale: f.get('locale') });
      setMsg(r.inviteSent ? { tone: 'ok', text: t.admin.created } : { tone: 'warn', text: `${t.admin.created} (e-mail sa nepodarilo odoslať – použite „${t.admin.resendInvite}“)` });
      form.reset();
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'danger', text: err instanceof Error ? err.message : t.common.error });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={onSubmit}>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="grid-3">
        <div className="field"><label htmlFor="n-name">{t.admin.clientName}</label><input id="n-name" name="name" className="input" required minLength={2} /></div>
        <div className="field"><label htmlFor="n-email">E-mail</label><input id="n-email" name="email" type="email" className="input" required /></div>
        <div className="field"><label htmlFor="n-loc">{t.common.language}</label><select id="n-loc" name="locale" className="select"><option value="sk">Slovenčina</option><option value="cs">Čeština</option></select></div>
      </div>
      <div className="row"><button className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{t.admin.addClient}</button><span className="small muted">{t.admin.addClientHelp}</span></div>
    </form>
  );
}

export function ClientActions({ uid, status, twoFactor, notes }: { uid: string; status: 'active' | 'disabled'; twoFactor: boolean; notes?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState(notes ?? '');
  async function act(body: Record<string, string>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(body.action);
    setError(null);
    try {
      await api(`/api/admin/clients/${uid}`, 'POST', body);
      toast(t.common.saved);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="card card-body stack">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="stack-sm">
        {status === 'active' ? (
          <button className="btn btn-danger btn-block" disabled={!!busy} onClick={() => act({ action: 'status', status: 'disabled' }, `${t.admin.disable}?`)}>{busy === 'status' && <Spinner />}{t.admin.disable}</button>
        ) : (
          <button className="btn btn-primary btn-block" disabled={!!busy} onClick={() => act({ action: 'status', status: 'active' })}>{busy === 'status' && <Spinner />}{t.admin.enable}</button>
        )}
        <button className="btn btn-block" disabled={!!busy} onClick={() => act({ action: 'resendInvite' })}>{busy === 'resendInvite' && <Spinner />}{t.admin.resendInvite}</button>
        {twoFactor && <button className="btn btn-block" disabled={!!busy} onClick={() => act({ action: 'reset2fa' }, 'Vypnúť klientovi 2FA (napr. pri strate telefónu)?')}>{busy === 'reset2fa' && <Spinner />}Reset 2FA</button>}
      </div>
      <div className="field">
        <label htmlFor="notes">{t.admin.notes}</label>
        <textarea id="notes" className="textarea" value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} />
        <div><button className="btn btn-sm" disabled={!!busy} onClick={() => act({ action: 'notes', notes: text })}>{busy === 'notes' && <Spinner />}{t.common.save}</button></div>
      </div>
    </div>
  );
}

export function LeadStatusSelect({ id, status }: { id: string; status: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState(status);
  return (
    <select
      className="select"
      style={{ minHeight: 34, width: 'auto' }}
      value={value}
      aria-label={t.common.status}
      onChange={async (e) => {
        const v = e.target.value;
        setValue(v);
        await api(`/api/admin/leads/${id}`, 'POST', { status: v }).then(() => router.refresh()).catch(() => setValue(status));
      }}
    >
      {(['new', 'contacted', 'converted', 'rejected'] as const).map((s) => <option key={s} value={s}>{t.admin.leadStatus[s]}</option>)}
    </select>
  );
}

export function AiTestButton() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; message: string; model?: string } | null>(null);
  return (
    <div className="stack-sm">
      <div><button className="btn btn-sm" disabled={busy} onClick={async () => {
        setBusy(true);
        setRes(await api<{ ok: boolean; message: string; model?: string }>('/api/admin/ai-test', 'POST').catch((e: Error) => ({ ok: false, message: e.message })));
        setBusy(false);
      }}>{busy && <Spinner />}{t.admin.aiTest}</button></div>
      {res && <Notice tone={res.ok ? 'ok' : 'danger'}>{res.ok ? `OK · ${res.model}` : res.message}</Notice>}
    </div>
  );
}
