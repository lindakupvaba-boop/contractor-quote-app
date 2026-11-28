import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { round2 } from './money';

/**
 * Reads a received e-invoice (UBL 2.1 Invoice / CreditNote, Peppol BIS 3.0) into expense fields.
 * fast-xml-parser does not resolve DTDs or external entities, so XXE is not possible.
 */
export interface ParsedEInvoice {
  kind: 'invoice' | 'creditNote';
  number: string;
  issueDate: string;
  dueDate?: string;
  currency: 'EUR' | 'CZK';
  supplierName: string;
  supplierIco?: string;
  supplierDic?: string;
  total: number;
  vatAmount: number;
  lines: { description: string; quantity: number; amount: number }[];
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  removeNSPrefix: true,
  processEntities: false,
  parseTagValue: false,
  isArray: (name) => ['InvoiceLine', 'CreditNoteLine', 'TaxTotal', 'PartyIdentification', 'PartyTaxScheme'].includes(name),
});

type Node = Record<string, unknown> | string | undefined;
const text = (n: Node): string => {
  if (n === undefined || n === null) return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n).trim();
  const t = (n as Record<string, unknown>)['#text'];
  return t === undefined ? '' : String(t).trim();
};
const get = (n: unknown, ...path: string[]): Node => {
  let cur: unknown = n;
  for (const p of path) {
    if (cur === undefined || cur === null) return undefined;
    cur = Array.isArray(cur) ? (cur[0] as Record<string, unknown>)?.[p] : (cur as Record<string, unknown>)[p];
  }
  return (Array.isArray(cur) ? cur[0] : cur) as Node;
};
const num = (n: Node) => {
  const v = Number(text(n).replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
};

export function parseUbl(xml: string): ParsedEInvoice {
  if (xml.length > 5_000_000) throw new Error('Súbor je príliš veľký.');
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('XML obsahuje nepovolené DTD/ENTITY.');
  const valid = XMLValidator.validate(xml);
  if (valid !== true) throw new Error('Súbor nie je platné XML.');
  const doc = parser.parse(xml) as Record<string, unknown>;
  const isCredit = !!doc.CreditNote;
  const root = (doc.Invoice ?? doc.CreditNote) as Record<string, unknown> | undefined;
  if (!root) throw new Error('Súbor nie je e-faktúra vo formáte UBL (Invoice / CreditNote).');

  const supplier = get(root, 'AccountingSupplierParty', 'Party');
  const taxSchemes = ((supplier as Record<string, unknown>)?.PartyTaxScheme as unknown[] | undefined) ?? [];
  const dicFromTax = taxSchemes.map((t) => text(get(t, 'CompanyID'))).find(Boolean);
  const endpoint = get(supplier, 'EndpointID') as Record<string, unknown> | undefined;
  const endpointDic = endpoint && endpoint['@schemeID'] === '0245' ? text(endpoint) : undefined;

  const taxTotals = (root.TaxTotal as unknown[] | undefined) ?? [];
  const vat = taxTotals.reduce<number>((s, t) => s + num(get(t, 'TaxAmount')), 0);
  const currency = text(get(root, 'DocumentCurrencyCode')) === 'CZK' ? 'CZK' : 'EUR';
  const sign = isCredit ? -1 : 1;
  const lines = ((root.InvoiceLine ?? root.CreditNoteLine) as unknown[] | undefined) ?? [];

  return {
    kind: isCredit ? 'creditNote' : 'invoice',
    number: text(get(root, 'ID')),
    issueDate: text(get(root, 'IssueDate')),
    dueDate: text(get(root, 'DueDate')) || undefined,
    currency,
    supplierName:
      text(get(supplier, 'PartyLegalEntity', 'RegistrationName')) || text(get(supplier, 'PartyName', 'Name')) || 'Neznámy dodávateľ',
    supplierIco: text(get(supplier, 'PartyLegalEntity', 'CompanyID')) || text(get(supplier, 'PartyIdentification', 'ID')) || undefined,
    supplierDic: endpointDic || (dicFromTax && !/^[A-Z]{2}/.test(dicFromTax) ? dicFromTax : undefined),
    total: round2(sign * num(get(root, 'LegalMonetaryTotal', 'PayableAmount'))),
    vatAmount: round2(sign * vat),
    lines: lines.slice(0, 200).map((l) => ({
      description: text(get(l, 'Item', 'Name')) || text(get(l, 'Item', 'Description')),
      quantity: num(get(l, isCredit ? 'CreditedQuantity' : 'InvoicedQuantity')),
      amount: round2(sign * num(get(l, 'LineExtensionAmount'))),
    })),
  };
}
