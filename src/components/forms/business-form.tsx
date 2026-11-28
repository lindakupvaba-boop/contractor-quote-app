'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast } from '../client-utils';
import { useI18n } from '../i18n';
import { Notice, Spinner } from '../ui';
import type { BusinessProfile } from '@/lib/types';

const empty: BusinessProfile = { name: '', address: { street: '', city: '', zip: '', country: 'SK' }, ico: '', dic: '', vatPayer: false, registry: '', iban: '', swift: '', email: '', phone: '', web: '' };

export function BusinessForm({ initial }: { initial?: BusinessProfile }) {
  const { t } = useI18n();
  const router = useRouter();
  const [b, setB] = useState<BusinessProfile>({ ...empty, ...initial, address: { ...empty.address, ...initial?.address } });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof BusinessProfile) => (e: React.ChangeEvent<HTMLInputElement>) => setB((p) => ({ ...p, [k]: e.target.value }));
  const setA = (k: keyof BusinessProfile['address']) => (e: React.ChangeEvent<HTMLInputElement>) => setB((p) => ({ ...p, address: { ...p.address, [k]: e.target.value } }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/account/business', 'PUT', b);
      toast(t.common.saved);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid-2">
        <div className="field span-2"><label htmlFor="b-name">{t.settings.name}</label><input id="b-name" className="input" value={b.name} onChange={set('name')} required autoComplete="organization" /></div>
        <div className="field span-2"><label htmlFor="b-street">{t.docs.street}</label><input id="b-street" className="input" value={b.address.street} onChange={setA('street')} autoComplete="street-address" /></div>
        <div className="field"><label htmlFor="b-zip">{t.docs.zip}</label><input id="b-zip" className="input" value={b.address.zip} onChange={setA('zip')} autoComplete="postal-code" /></div>
        <div className="field"><label htmlFor="b-city">{t.docs.city}</label><input id="b-city" className="input" value={b.address.city} onChange={setA('city')} autoComplete="address-level2" /></div>
        <div className="field"><label htmlFor="b-ico">{t.settings.ico}</label><input id="b-ico" className="input" value={b.ico} onChange={set('ico')} inputMode="numeric" maxLength={12} /></div>
        <div className="field"><label htmlFor="b-dic">{t.settings.dic}</label><input id="b-dic" className="input" value={b.dic} onChange={set('dic')} inputMode="numeric" maxLength={14} /></div>
        <div className="field span-2"><label htmlFor="b-reg">{t.settings.registry}</label><input id="b-reg" className="input" value={b.registry} onChange={set('registry')} placeholder={t.settings.registryHelp} /><span className="hint">{t.settings.registryHelp}</span></div>
        <div className="field"><label htmlFor="b-iban">{t.settings.iban}</label><input id="b-iban" className="input mono" value={b.iban} onChange={set('iban')} placeholder="SK.." /></div>
        <div className="field"><label htmlFor="b-swift">{t.settings.swift} <span className="muted">({t.common.optional})</span></label><input id="b-swift" className="input mono" value={b.swift ?? ''} onChange={set('swift')} maxLength={11} /></div>
        <div className="field"><label htmlFor="b-email">{t.settings.email}</label><input id="b-email" type="email" className="input" value={b.email ?? ''} onChange={set('email')} /></div>
        <div className="field"><label htmlFor="b-phone">{t.settings.phone}</label><input id="b-phone" type="tel" className="input" value={b.phone ?? ''} onChange={set('phone')} /></div>
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={b.vatPayer} onChange={(e) => setB((p) => ({ ...p, vatPayer: e.target.checked }))} />
        <span>{t.settings.vatPayer}<span className="hint" style={{ display: 'block', color: 'var(--muted)' }}>{t.settings.vatPayerHelp}</span></span>
      </label>
      <div><button className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{t.common.save}</button></div>
    </form>
  );
}
