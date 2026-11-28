'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, FileUp, PenLine, UploadCloud } from 'lucide-react';
import { api, toast } from './client-utils';
import { useI18n } from './i18n';
import { Notice, Spinner } from './ui';
import type { Expense } from '@/lib/types';

const MAX = 10 * 1024 * 1024;

/** Downscales large photos in the browser: faster upload on mobile data and better AI reading. */
async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024 && file.type !== 'image/heic') return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('compress'))), 'image/jpeg', 0.85));
  } catch {
    return file;
  }
}

export function ExpenseUpload() {
  const { t } = useI18n();
  const router = useRouter();
  const camRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > MAX && !file.type.startsWith('image/')) return setError(t.expenses.uploadHelp);
    setBusy(file.type.startsWith('image/') ? t.expenses.reading : t.expenses.processing);
    try {
      const blob = await compressImage(file);
      if (blob.size > MAX) throw new Error(t.expenses.uploadHelp);
      const name = blob === file ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg';
      const form = new FormData();
      form.append('file', blob, name);
      const res = await api<{ expense: Expense; notice?: string }>('/api/expenses/upload', 'POST', form);
      if (res.notice) toast(res.notice);
      else if (res.expense.source === 'xml') toast(t.expenses.xmlImported);
      router.push(`/app/expenses?edit=${res.expense.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBusy(null);
      if (camRef.current) camRef.current.value = '';
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div
      className={`dropzone ${drag ? 'drag' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
    >
      <div className="icon" aria-hidden>{busy ? <Spinner size={22} /> : <UploadCloud />}</div>
      <h2>{busy ?? t.expenses.upload}</h2>
      <p className="small muted" style={{ marginTop: 4 }}>{t.expenses.uploadHelp}</p>
      {error && <div style={{ marginTop: 12, textAlign: 'left' }}><Notice tone="danger">{error}</Notice></div>}
      <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
        <button type="button" className="btn btn-primary" onClick={() => camRef.current?.click()} disabled={!!busy}><Camera aria-hidden />{t.expenses.takePhoto}</button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={!!busy}><FileUp aria-hidden />{t.expenses.chooseFile}</button>
        <a href="/app/expenses?edit=new" className="btn btn-ghost"><PenLine aria-hidden />{t.expenses.manual}</a>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>{t.expenses.dropHere}</p>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => upload(e.target.files)} />
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.xml,application/xml,text/xml" hidden onChange={(e) => upload(e.target.files)} />
    </div>
  );
}
