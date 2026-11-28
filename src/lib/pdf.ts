import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { BusinessProfile, Locale, SalesDocument } from './types';
import { formatDate, formatMoney, formatNumber, lineTotal } from './money';
import { payBySquarePng } from './paybysquare';

const L = {
  sk: {
    invoice: 'Faktúra', quote: 'Cenová ponuka', number: 'Číslo', supplier: 'Dodávateľ', customer: 'Odberateľ',
    issueDate: 'Dátum vyhotovenia', deliveryDate: 'Dátum dodania', dueDate: 'Dátum splatnosti', validUntil: 'Platnosť ponuky do',
    ico: 'IČO', dic: 'DIČ', icDph: 'IČ DPH', iban: 'IBAN', vs: 'Variabilný symbol', payment: 'Platobné údaje',
    method: 'Spôsob úhrady', transfer: 'Bankový prevod', desc: 'Popis', qty: 'Množstvo', unit: 'MJ', price: 'Cena/MJ', total: 'Spolu',
    toPay: 'Celkom k úhrade', totalQuote: 'Celková cena', notVat: 'Dodávateľ nie je platiteľom DPH.', inclusions: 'Cena zahŕňa',
    exclusions: 'Cena nezahŕňa', note: 'Poznámka', page: 'Strana', scan: 'Zaplaťte cez PAY by square', estimate: 'odhad',
    paid: 'UHRADENÉ', cancelled: 'STORNOVANÉ',
  },
  cs: {
    invoice: 'Faktura', quote: 'Cenová nabídka', number: 'Číslo', supplier: 'Dodavatel', customer: 'Odběratel',
    issueDate: 'Datum vystavení', deliveryDate: 'Datum dodání', dueDate: 'Datum splatnosti', validUntil: 'Platnost nabídky do',
    ico: 'IČO', dic: 'DIČ', icDph: 'IČ DPH', iban: 'IBAN', vs: 'Variabilní symbol', payment: 'Platební údaje',
    method: 'Způsob úhrady', transfer: 'Bankovní převod', desc: 'Popis', qty: 'Množství', unit: 'MJ', price: 'Cena/MJ', total: 'Celkem',
    toPay: 'Celkem k úhradě', totalQuote: 'Celková cena', notVat: 'Dodavatel není plátcem DPH.', inclusions: 'Cena zahrnuje',
    exclusions: 'Cena nezahrnuje', note: 'Poznámka', page: 'Strana', scan: 'Zaplaťte přes PAY by square', estimate: 'odhad',
    paid: 'UHRAZENO', cancelled: 'STORNOVÁNO',
  },
};

const ink = rgb(0.11, 0.13, 0.16);
const muted = rgb(0.42, 0.45, 0.5);
const line = rgb(0.86, 0.87, 0.89);
const accent = rgb(0.06, 0.4, 0.34);

const fontPath = (w: string, f: string) => path.join(process.cwd(), 'node_modules/@expo-google-fonts/inter', w, f);

export async function renderDocumentPdf(seller: BusinessProfile, doc: SalesDocument, locale: Locale): Promise<Uint8Array> {
  const t = L[locale] ?? L.sk;
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [regBytes, boldBytes] = await Promise.all([
    readFile(fontPath('400Regular', 'Inter_400Regular.ttf')),
    readFile(fontPath('600SemiBold', 'Inter_600SemiBold.ttf')),
  ]);
  const reg = await pdf.embedFont(regBytes, { subset: false });
  const bold = await pdf.embedFont(boldBytes, { subset: false });
  const title = `${doc.type === 'invoice' ? t.invoice : t.quote} ${doc.number || ''}`.trim();
  pdf.setTitle(title);
  pdf.setAuthor(seller.name);
  pdf.setCreator('Účtovná kancelária – klientsky portál');
  pdf.setLanguage(locale === 'cs' ? 'cs-CZ' : 'sk-SK');

  const W = 595.28, H = 841.89, M = 48;
  const pages: PDFPage[] = [];
  let page = pdf.addPage([W, H]);
  pages.push(page);
  let y = H - M;

  const text = (s: string, x: number, yy: number, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb> } = {}) =>
    page.drawText(s, { x, y: yy, size: o.size ?? 9.5, font: o.font ?? reg, color: o.color ?? ink });
  const right = (s: string, xr: number, yy: number, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb> } = {}) => {
    const f = o.font ?? reg, size = o.size ?? 9.5;
    text(s, xr - f.widthOfTextAtSize(s, size), yy, o);
  };
  const wrap = (s: string, width: number, f: PDFFont = reg, size = 9.5) => {
    const out: string[] = [];
    for (const para of s.split('\n')) {
      let cur = '';
      for (const word of para.split(/\s+/)) {
        const next = cur ? `${cur} ${word}` : word;
        if (f.widthOfTextAtSize(next, size) > width && cur) {
          out.push(cur);
          cur = word;
        } else cur = next;
      }
      out.push(cur);
    }
    return out;
  };
  const newPage = () => {
    page = pdf.addPage([W, H]);
    pages.push(page);
    y = H - M;
  };
  const ensure = (needed: number) => {
    if (y - needed < M + 40) newPage();
  };

  // Header
  text(doc.type === 'invoice' ? t.invoice.toUpperCase() : t.quote.toUpperCase(), M, y - 4, { size: 20, font: bold });
  right(doc.number ? `${t.number}: ${doc.number}` : '', W - M, y - 2, { size: 11, font: bold });
  y -= 22;
  page.drawRectangle({ x: M, y, width: W - 2 * M, height: 2, color: accent });
  y -= 22;

  // Parties
  const colW = (W - 2 * M - 24) / 2;
  const partyBlock = (x: number, label: string, p: { name: string; address: { street: string; city: string; zip: string; country: string }; ico?: string; dic?: string; icDph?: string; extra?: string[] }) => {
    let yy = y;
    text(label.toUpperCase(), x, yy, { size: 7.5, font: bold, color: muted });
    yy -= 14;
    for (const l of wrap(p.name, colW, bold, 10.5)) {
      text(l, x, yy, { size: 10.5, font: bold });
      yy -= 14;
    }
    const lines = [p.address.street, [p.address.zip, p.address.city].filter(Boolean).join(' '), p.address.country && p.address.country !== 'SK' ? p.address.country : ''];
    if (p.ico) lines.push(`${t.ico}: ${p.ico}`);
    if (p.dic) lines.push(`${t.dic}: ${p.dic}`);
    if (p.icDph) lines.push(`${t.icDph}: ${p.icDph}`);
    for (const l of [...lines, ...(p.extra ?? [])].filter(Boolean)) {
      for (const w of wrap(l, colW, reg, 9)) {
        text(w, x, yy, { size: 9, color: rgb(0.25, 0.27, 0.3) });
        yy -= 12.5;
      }
    }
    return yy;
  };
  const yl = partyBlock(M, t.supplier, { ...seller, icDph: seller.vatPayer ? seller.icDph : undefined, extra: [seller.registry, seller.email, seller.phone].filter(Boolean) as string[] });
  const yr = partyBlock(M + colW + 24, t.customer, doc.customer);
  y = Math.min(yl, yr) - 10;

  // Dates & payment
  page.drawRectangle({ x: M, y: y - 62, width: W - 2 * M, height: 62, color: rgb(0.965, 0.97, 0.975) });
  const facts: [string, string][] = doc.type === 'invoice'
    ? [[t.issueDate, formatDate(doc.issueDate)], [t.deliveryDate, formatDate(doc.deliveryDate)], [t.dueDate, formatDate(doc.dueDate)], [t.vs, doc.variableSymbol ?? '']]
    : [[t.issueDate, formatDate(doc.issueDate)], [t.validUntil, formatDate(doc.validUntil ?? doc.dueDate)]];
  const fw = (W - 2 * M - 24) / 4;
  facts.forEach(([k, v], i) => {
    text(k, M + 12 + i * fw, y - 20, { size: 7.5, color: muted });
    text(v, M + 12 + i * fw, y - 34, { size: 10, font: bold });
  });
  if (doc.type === 'invoice' && seller.iban) {
    text(`${t.iban}: ${seller.iban.replace(/(.{4})/g, '$1 ').trim()}${seller.swift ? `   SWIFT: ${seller.swift}` : ''}   ·   ${t.method}: ${t.transfer}`, M + 12, y - 52, { size: 8.5, color: rgb(0.25, 0.27, 0.3) });
  }
  y -= 84;

  // Items table
  const cols = { desc: M, qty: W - M - 250, unit: W - M - 190, price: W - M - 80, total: W - M };
  const header = () => {
    text(t.desc, cols.desc, y, { size: 8, font: bold, color: muted });
    right(t.qty, cols.qty + 40, y, { size: 8, font: bold, color: muted });
    text(t.unit, cols.unit, y, { size: 8, font: bold, color: muted });
    right(t.price, cols.price, y, { size: 8, font: bold, color: muted });
    right(t.total, cols.total, y, { size: 8, font: bold, color: muted });
    y -= 8;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: line });
    y -= 14;
  };
  header();
  for (const item of doc.items) {
    const descLines = wrap(item.description + (item.estimated && doc.type === 'quote' ? ` (${t.estimate})` : ''), cols.qty - cols.desc - 10);
    ensure(descLines.length * 12 + 10);
    if (y > H - M - 5) header();
    text(formatNumber(item.quantity, locale, 3), cols.qty + 40 - reg.widthOfTextAtSize(formatNumber(item.quantity, locale, 3), 9.5), y);
    text(item.unit, cols.unit, y);
    right(formatMoney(item.unitPrice, doc.currency, locale), cols.price, y);
    right(formatMoney(lineTotal(item), doc.currency, locale), cols.total, y, { font: bold });
    for (const l of descLines) {
      text(l, cols.desc, y);
      y -= 12;
    }
    y -= 4;
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.4, color: line });
    y -= 6;
  }

  // Total
  ensure(60);
  y -= 6;
  const totalLabel = doc.type === 'invoice' ? t.toPay : t.totalQuote;
  page.drawRectangle({ x: W - M - 230, y: y - 30, width: 230, height: 38, color: accent });
  text(totalLabel, W - M - 218, y - 16, { size: 10, font: bold, color: rgb(1, 1, 1) });
  right(formatMoney(doc.total, doc.currency, locale), W - M - 12, y - 17, { size: 13, font: bold, color: rgb(1, 1, 1) });
  if (!seller.vatPayer) text(t.notVat, M, y - 16, { size: 9, font: bold });
  y -= 52;

  if (doc.status === 'paid' || doc.status === 'cancelled') {
    text(doc.status === 'paid' ? t.paid : t.cancelled, M, y, { size: 12, font: bold, color: doc.status === 'paid' ? accent : rgb(0.7, 0.15, 0.15) });
    y -= 22;
  }

  // Quote extras & note
  const listBlock = (label: string, items?: string[]) => {
    if (!items?.length) return;
    ensure(30);
    text(label, M, y, { size: 9.5, font: bold });
    y -= 14;
    for (const it of items) {
      for (const [i, l] of wrap(it, W - 2 * M - 14).entries()) {
        ensure(14);
        text(i === 0 ? '•' : '', M, y, { color: muted });
        text(l, M + 12, y, { size: 9 });
        y -= 12;
      }
    }
    y -= 8;
  };
  listBlock(t.inclusions, doc.inclusions);
  listBlock(t.exclusions, doc.exclusions);
  if (doc.note) listBlock(t.note, [doc.note]);

  // PAY by square
  if (doc.type === 'invoice' && doc.status !== 'paid' && doc.status !== 'cancelled') {
    const png = await payBySquarePng({
      iban: seller.iban, swift: seller.swift, amount: doc.total, currency: doc.currency,
      variableSymbol: doc.variableSymbol, dueDate: doc.dueDate, note: `${t.invoice} ${doc.number}`, beneficiary: seller.name,
    });
    if (png) {
      ensure(120);
      const img = await pdf.embedPng(png);
      page.drawImage(img, { x: M, y: y - 100, width: 100, height: 100 });
      text(t.scan, M + 112, y - 46, { size: 9, font: bold });
      text(`${formatMoney(doc.total, doc.currency, locale)} · ${t.vs} ${doc.variableSymbol ?? ''}`, M + 112, y - 60, { size: 9, color: muted });
      y -= 112;
    }
  }

  // Footer on every page
  pages.forEach((p, i) => {
    const footer = [seller.name, seller.ico ? `${t.ico} ${seller.ico}` : '', seller.registry].filter(Boolean).join(' · ');
    p.drawLine({ start: { x: M, y: M - 6 }, end: { x: W - M, y: M - 6 }, thickness: 0.4, color: line });
    p.drawText(footer.slice(0, 140), { x: M, y: M - 20, size: 7.5, font: reg, color: muted });
    const pg = `${t.page} ${i + 1}/${pages.length}`;
    p.drawText(pg, { x: W - M - reg.widthOfTextAtSize(pg, 7.5), y: M - 20, size: 7.5, font: reg, color: muted });
  });

  return pdf.save();
}
