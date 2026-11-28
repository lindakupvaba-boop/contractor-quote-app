export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type DetectedType = { kind: 'image' | 'pdf' | 'xml'; mime: string; ext: string } | null;

/** Detects the real file type from its first bytes – the browser-provided MIME type is not trusted. */
export function detectFileType(buf: Uint8Array): DetectedType {
  const b = (i: number) => buf[i];
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50)
    return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (b(0) === 0x25 && b(1) === 0x50 && b(2) === 0x44 && b(3) === 0x46) return { kind: 'pdf', mime: 'application/pdf', ext: 'pdf' };
  const head = new TextDecoder().decode(buf.subarray(0, 200)).replace(/^﻿/, '').trimStart();
  if (head.startsWith('<?xml') || head.startsWith('<Invoice') || head.startsWith('<CreditNote') || /^<\w+:(Invoice|CreditNote)/.test(head))
    return { kind: 'xml', mime: 'application/xml', ext: 'xml' };
  return null;
}

export const safeFileName = (name: string, ext: string) => {
  const base = name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w-]+/g, '_').slice(0, 60) || 'doklad';
  return `${base}.${ext}`;
};
