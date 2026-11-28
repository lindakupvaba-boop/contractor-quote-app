'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, MicOff, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api } from './client-utils';
import { useI18n } from './i18n';
import { Notice, Spinner } from './ui';
import { UNITS } from '@/lib/units';
import { addDays, formatMoney, lineTotal, round2, todayIso } from '@/lib/money';
import type { DocType, LineItem, Party, SalesDocument } from '@/lib/types';

type Draft = Omit<SalesDocument, 'id' | 'number' | 'status' | 'total' | 'createdAt' | 'updatedAt' | 'variableSymbol' | 'paidAt' | 'sourceQuoteId'>;

const emptyParty = (): Party => ({ name: '', address: { street: '', city: '', zip: '', country: 'SK' }, ico: '', dic: '', email: '' });
const emptyItem = (): LineItem => ({ description: '', quantity: 1, unit: 'ks', unitPrice: 0 });

function initialDraft(type: DocType): Draft {
  const today = todayIso();
  return {
    type,
    issueDate: today,
    deliveryDate: today,
    dueDate: addDays(today, 14),
    validUntil: type === 'quote' ? addDays(today, 30) : undefined,
    customer: emptyParty(),
    items: [emptyItem()],
    currency: 'EUR',
    note: '',
    inclusions: [],
    exclusions: [],
  };
}

type AiResult = {
  title?: string; customerName?: string; customerAddress?: string; note?: string;
  items: LineItem[]; inclusions: string[]; exclusions: string[];
};

interface SpeechRec {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
}

export function DocumentEditor({ type, existing, customers, aiEnabled }: {
  type: DocType; existing?: SalesDocument; customers: Party[]; aiEnabled: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [d, setD] = useState<Draft>(() => (existing ? { ...existing, note: existing.note ?? '' } : initialDraft(type)));
  const [busy, setBusy] = useState<'save' | 'issue' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    setSpeechSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  const total = useMemo(() => round2(d.items.reduce((s, i) => s + lineTotal(i), 0)), [d.items]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const setCustomer = (patch: Partial<Party>) => setD((p) => ({ ...p, customer: { ...p.customer, ...patch } }));
  const setAddress = (patch: Partial<Party['address']>) => setD((p) => ({ ...p, customer: { ...p.customer, address: { ...p.customer.address, ...patch } } }));
  const setItem = (idx: number, patch: Partial<LineItem>) =>
    setD((p) => ({ ...p, items: p.items.map((it, i) => (i === idx ? { ...it, ...patch, ...(patch.unitPrice !== undefined ? { estimated: false } : {}) } : it)) }));

  const pickCustomer = (name: string) => {
    const match = customers.find((c) => c.name === name);
    if (match) setD((p) => ({ ...p, customer: { ...emptyParty(), ...match } }));
    else setCustomer({ name });
  };

  function toggleDictation() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = locale === 'cs' ? 'cs-CZ' : 'sk-SK';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let text = '';
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (text) setNotes((n) => (n ? `${n.trim()} ${text.trim()}` : text.trim()));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function runAi() {
    setAiBusy(true);
    setAiError(null);
    try {
      const r = await api<AiResult>('/api/ai/quote', 'POST', { notes });
      setD((p) => {
        const onlyEmpty = p.items.every((i) => !i.description.trim());
        const customer = { ...p.customer };
        if (!customer.name && r.customerName) customer.name = r.customerName;
        if (!customer.address.street && r.customerAddress) customer.address = { ...customer.address, street: r.customerAddress };
        return {
          ...p,
          customer,
          items: onlyEmpty ? r.items : [...p.items, ...r.items],
          inclusions: p.type === 'quote' ? [...(p.inclusions ?? []), ...r.inclusions] : p.inclusions,
          exclusions: p.type === 'quote' ? [...(p.exclusions ?? []), ...r.exclusions] : p.exclusions,
          note: p.note || r.note || '',
        };
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setAiBusy(false);
    }
  }

  async function save(issue: boolean) {
    setBusy(issue ? 'issue' : 'save');
    setError(null);
    const payload = {
      ...d,
      items: d.items.filter((i) => i.description.trim()),
      note: d.note?.trim() || undefined,
      validUntil: d.type === 'quote' ? d.validUntil : undefined,
      inclusions: d.type === 'quote' ? (d.inclusions ?? []).map((s) => s.trim()).filter(Boolean) : undefined,
      exclusions: d.type === 'quote' ? (d.exclusions ?? []).map((s) => s.trim()).filter(Boolean) : undefined,
    };
    try {
      let id = existing?.id;
      if (id) await api(`/api/documents/${id}`, 'PUT', payload);
      else id = (await api<{ id: string }>('/api/documents', 'POST', payload)).id;
      if (issue) await api(`/api/documents/${id}`, 'POST', { action: 'issue' });
      router.push(`/app/documents/${id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
      setBusy(null);
    }
  }

  const lines = (v?: string[]) => (v ?? []).join('\n');
  const fromLines = (s: string) => s.split('\n');

  return (
    <div className="layout-split editor-split">
      <div className="stack">
        {error && <Notice tone="danger">{error}</Notice>}

        <section className="card">
          <div className="card-header"><h2>{t.docs.customer}</h2></div>
          <div className="card-body grid-2">
            <div className="field span-2">
              <label htmlFor="c-name">{t.docs.customerName}</label>
              <input id="c-name" className="input" list="known-customers" value={d.customer.name} onChange={(e) => pickCustomer(e.target.value)} required autoComplete="off" />
              <datalist id="known-customers">{customers.map((c) => <option key={c.name} value={c.name} />)}</datalist>
            </div>
            <div className="field span-2"><label htmlFor="c-street">{t.docs.street}</label><input id="c-street" className="input" value={d.customer.address.street} onChange={(e) => setAddress({ street: e.target.value })} /></div>
            <div className="field"><label htmlFor="c-zip">{t.docs.zip}</label><input id="c-zip" className="input" value={d.customer.address.zip} onChange={(e) => setAddress({ zip: e.target.value })} inputMode="numeric" /></div>
            <div className="field"><label htmlFor="c-city">{t.docs.city}</label><input id="c-city" className="input" value={d.customer.address.city} onChange={(e) => setAddress({ city: e.target.value })} /></div>
            <div className="field"><label htmlFor="c-ico">{t.docs.ico} <span className="muted">({t.common.optional})</span></label><input id="c-ico" className="input" value={d.customer.ico ?? ''} onChange={(e) => setCustomer({ ico: e.target.value })} inputMode="numeric" /></div>
            <div className="field"><label htmlFor="c-dic">{t.docs.dic} <span className="muted">({t.common.optional})</span></label><input id="c-dic" className="input" value={d.customer.dic ?? ''} onChange={(e) => setCustomer({ dic: e.target.value })} inputMode="numeric" /></div>
            <div className="field"><label htmlFor="c-icdph">{t.docs.icDph} <span className="muted">({t.common.optional})</span></label><input id="c-icdph" className="input" value={d.customer.icDph ?? ''} onChange={(e) => setCustomer({ icDph: e.target.value })} /></div>
            <div className="field"><label htmlFor="c-email">{t.docs.customerEmail} <span className="muted">({t.common.optional})</span></label><input id="c-email" type="email" className="input" value={d.customer.email ?? ''} onChange={(e) => setCustomer({ email: e.target.value })} /></div>
          </div>
        </section>

        <section className="card">
          <div className="card-header"><h2>{d.type === 'invoice' ? t.docs.invoice : t.docs.quote}</h2></div>
          <div className="card-body grid-3">
            <div className="field"><label htmlFor="d-issue">{t.docs.issueDate}</label><input id="d-issue" type="date" className="input" value={d.issueDate} onChange={(e) => set('issueDate', e.target.value)} required /></div>
            {d.type === 'invoice' ? (
              <>
                <div className="field"><label htmlFor="d-delivery">{t.docs.deliveryDate}</label><input id="d-delivery" type="date" className="input" value={d.deliveryDate} onChange={(e) => set('deliveryDate', e.target.value)} required /></div>
                <div className="field"><label htmlFor="d-due">{t.docs.dueDate}</label><input id="d-due" type="date" className="input" value={d.dueDate} onChange={(e) => set('dueDate', e.target.value)} required /></div>
              </>
            ) : (
              <div className="field"><label htmlFor="d-valid">{t.docs.validUntil}</label><input id="d-valid" type="date" className="input" value={d.validUntil ?? ''} onChange={(e) => setD((p) => ({ ...p, validUntil: e.target.value, dueDate: e.target.value }))} /></div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header"><h2>{t.docs.items}</h2><span className="small muted">{t.docs.vatNote}</span></div>
          <div className="card-body">
            <div className="items">
              <div className="items-head" aria-hidden>
                <span>{t.docs.description}</span><span className="right">{t.docs.quantity}</span><span>{t.docs.unit}</span><span className="right">{t.docs.unitPrice}</span><span className="right">{t.docs.lineTotal}</span><span />
              </div>
              {d.items.map((it, idx) => (
                <div className="item-row" key={idx}>
                  <div className="field desc">
                    <label className="sr-md" htmlFor={`i-desc-${idx}`}>{t.docs.description}</label>
                    <input id={`i-desc-${idx}`} className="input" value={it.description} onChange={(e) => setItem(idx, { description: e.target.value })} placeholder={t.docs.description} />
                  </div>
                  <div className="field">
                    <label className="sr-md" htmlFor={`i-qty-${idx}`}>{t.docs.quantity}</label>
                    <input id={`i-qty-${idx}`} className="input num" type="number" step="any" inputMode="decimal" value={Number.isFinite(it.quantity) ? it.quantity : ''} onChange={(e) => setItem(idx, { quantity: e.target.valueAsNumber || 0 })} />
                  </div>
                  <div className="field">
                    <label className="sr-md" htmlFor={`i-unit-${idx}`}>{t.docs.unit}</label>
                    <select id={`i-unit-${idx}`} className="select" value={it.unit} onChange={(e) => setItem(idx, { unit: e.target.value })}>
                      {UNITS.map((u) => <option key={u.value} value={u.value}>{u.value}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label className="sr-md" htmlFor={`i-price-${idx}`}>{t.docs.unitPrice} {it.estimated && <span className="badge badge-warn">{t.docs.estimated}</span>}</label>
                    <input id={`i-price-${idx}`} className="input num" type="number" step="0.01" inputMode="decimal" value={Number.isFinite(it.unitPrice) ? it.unitPrice : ''} onChange={(e) => setItem(idx, { unitPrice: e.target.valueAsNumber || 0 })} aria-describedby={it.estimated ? `i-est-${idx}` : undefined} title={it.estimated ? t.docs.estimatedHint : undefined} style={it.estimated ? { borderColor: 'var(--warn)' } : undefined} />
                    {it.estimated && <span id={`i-est-${idx}`} className="sr-only">{t.docs.estimatedHint}</span>}
                  </div>
                  <div className="line-total num">{formatMoney(lineTotal(it), d.currency, locale)}</div>
                  <button type="button" className="btn btn-ghost btn-icon remove" onClick={() => setD((p) => ({ ...p, items: p.items.length > 1 ? p.items.filter((_, i) => i !== idx) : [emptyItem()] }))} aria-label={t.docs.removeItem} title={t.docs.removeItem}>
                    <Trash2 aria-hidden />
                  </button>
                </div>
              ))}
            </div>
            <div className="row-between" style={{ marginTop: 12 }}>
              <button type="button" className="btn btn-sm" onClick={() => setD((p) => ({ ...p, items: [...p.items, emptyItem()] }))}><Plus aria-hidden />{t.docs.addItem}</button>
              <div className="totals"><div><span className="muted small">{t.common.total} </span><span className="grand">{formatMoney(total, d.currency, locale)}</span></div></div>
            </div>
            {d.items.some((i) => i.estimated) && <div style={{ marginTop: 12 }}><Notice tone="warn">{t.docs.estimatedHint}</Notice></div>}
          </div>
        </section>

        <section className="card">
          <div className="card-body stack">
            {d.type === 'quote' && (
              <div className="grid-2">
                <div className="field"><label htmlFor="d-inc">{t.docs.inclusions} <span className="muted">({t.docs.onePerLine})</span></label><textarea id="d-inc" className="textarea" value={lines(d.inclusions)} onChange={(e) => set('inclusions', fromLines(e.target.value))} /></div>
                <div className="field"><label htmlFor="d-exc">{t.docs.exclusions} <span className="muted">({t.docs.onePerLine})</span></label><textarea id="d-exc" className="textarea" value={lines(d.exclusions)} onChange={(e) => set('exclusions', fromLines(e.target.value))} /></div>
              </div>
            )}
            <div className="field"><label htmlFor="d-note">{t.docs.note} <span className="muted">({t.common.optional})</span></label><textarea id="d-note" className="textarea" value={d.note ?? ''} onChange={(e) => set('note', e.target.value)} maxLength={2000} /></div>
          </div>
        </section>

        <div className="sticky-actions row-between">
          <span className="small muted">{t.docs.issueHelp}</span>
          <div className="row">
            <button type="button" className="btn" onClick={() => save(false)} disabled={!!busy}>{busy === 'save' && <Spinner />}{t.common.save}</button>
            <button type="button" className="btn btn-primary" onClick={() => save(true)} disabled={!!busy}>{busy === 'issue' && <Spinner />}{t.docs.issue}</button>
          </div>
        </div>
      </div>

      <aside>
        <section className="card">
          <div className="card-header"><div><h2 className="row"><Sparkles width={18} aria-hidden />{t.docs.ai}</h2><p>{t.docs.aiHelp}</p></div></div>
          <div className="card-body stack-sm">
            {!aiEnabled ? (
              <Notice tone="info">AI nie je nakonfigurovaná.</Notice>
            ) : (
              <>
                <textarea className="textarea" style={{ minHeight: 140 }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.docs.aiPlaceholder} aria-label={t.docs.ai} maxLength={4000} />
                {aiError && <Notice tone="danger">{aiError}</Notice>}
                <div className="row">
                  {speechSupported && (
                    <button type="button" className={`btn ${listening ? 'btn-danger' : ''}`} onClick={toggleDictation} aria-pressed={listening}>
                      {listening ? <MicOff aria-hidden /> : <Mic aria-hidden />}
                      {listening ? t.docs.listening : t.docs.dictate}
                    </button>
                  )}
                  <button type="button" className="btn btn-primary" onClick={runAi} disabled={aiBusy || notes.trim().length < 5} style={{ flex: 1 }}>
                    {aiBusy ? <Spinner /> : <Sparkles aria-hidden />}
                    {aiBusy ? t.docs.aiWorking : t.docs.aiGenerate}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
