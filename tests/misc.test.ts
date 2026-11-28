import { describe, expect, it } from 'vitest';
import { decode } from 'bysquare/pay';
import { toCsv } from '@/lib/csv';
import { isValidIban } from '@/lib/schemas';
import { detectFileType, safeFileName } from '@/lib/files';
import { documentTotal } from '@/lib/money';
import { normalizeUnit } from '@/lib/units';
import { extractJson } from '@/lib/ai';
import { payBySquarePng } from '@/lib/paybysquare';

describe('csv', () => {
  it('uses BOM, semicolons, decimal comma and blocks formula injection', () => {
    const csv = toCsv(['a', 'b'], [['=SUM(A1)', 12.5], ['x;y', null]]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain("'=SUM(A1);12,50");
    expect(csv).toContain('"x;y";');
  });
});

describe('validation helpers', () => {
  it('checks IBAN', () => {
    expect(isValidIban('SK3112000000198742637541')).toBe(true);
    expect(isValidIban('SK3112000000198742637542')).toBe(false);
  });
  it('detects file types by magic bytes, not by name', () => {
    expect(detectFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
    expect(detectFileType(new TextEncoder().encode('%PDF-1.7'))?.kind).toBe('pdf');
    expect(detectFileType(new TextEncoder().encode('﻿<?xml version="1.0"?><Invoice/>'))?.kind).toBe('xml');
    expect(detectFileType(new TextEncoder().encode('<html><script>'))).toBeNull();
    expect(safeFileName('../../etc/passwd.jpg', 'jpg')).toBe('_etc_passwd.jpg');
  });
  it('totals and units', () => {
    expect(documentTotal([{ quantity: 3, unitPrice: 0.1 }, { quantity: 1, unitPrice: 0.2 }])).toBe(0.5);
    expect(normalizeUnit('m2')).toBe('m²');
    expect(normalizeUnit('hodiny')).toBe('hod');
    expect(normalizeUnit('???')).toBe('ks');
  });
});

describe('ai json extraction', () => {
  it('handles fences and think blocks', () => {
    expect(extractJson('<think>hmm {x}</think>Tu je:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
});

describe('PAY by square', () => {
  it('produces a QR png for EUR invoices', async () => {
    const png = await payBySquarePng({ iban: 'SK3112000000198742637541', amount: 190.58, currency: 'EUR', variableSymbol: '20270001', beneficiary: 'Ján Novák', dueDate: '2027-01-29' });
    expect(png?.[0]).toBe(0x89);
    expect(await payBySquarePng({ iban: '', amount: 1, currency: 'EUR', beneficiary: 'x' })).toBeNull();
  });
  it('encodes a decodable payload', async () => {
    const { encode, PaymentOptions, CurrencyCode } = await import('bysquare/pay');
    const qr = encode({ payments: [{ type: PaymentOptions.PaymentOrder, amount: 10, currencyCode: CurrencyCode.EUR, variableSymbol: '123', bankAccounts: [{ iban: 'SK3112000000198742637541' }], beneficiary: { name: 'Test' } }] });
    expect(decode(qr).payments[0].amount).toBe(10);
  });
});
