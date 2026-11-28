import { describe, expect, it } from 'vitest';
import { XMLValidator } from 'fast-xml-parser';
import { buildUblInvoice, validateForEInvoice } from '@/lib/ubl';
import { parseUbl } from '@/lib/ubl-import';
import type { BusinessProfile, SalesDocument } from '@/lib/types';

const seller: BusinessProfile = {
  name: 'Ján Novák – Elektro & <Svetlo>', address: { street: 'Hlavná 1', city: 'Žilina', zip: '010 01', country: 'SK' },
  ico: '12345678', dic: '1023456789', vatPayer: false, registry: 'Živnostenský register OÚ Žilina, č. 580-12345',
  iban: 'SK3112000000198742637541', email: 'jan@example.sk',
};
const doc: SalesDocument = {
  id: 'x', type: 'invoice', number: '2027/0001', status: 'issued', issueDate: '2027-01-15', deliveryDate: '2027-01-10', dueDate: '2027-01-29',
  customer: { name: 'Firma s.r.o.', address: { street: 'Nová 5', city: 'Martin', zip: '036 01', country: 'SK' }, ico: '87654321', dic: '2020123456' },
  items: [
    { description: 'Montáž rozvádzača', quantity: 6, unit: 'hod', unitPrice: 25 },
    { description: 'Kábel CYKY 3x2,5', quantity: 42.5, unit: 'm', unitPrice: 1.19 },
    { description: 'Zľava', quantity: 1, unit: 'paušál', unitPrice: -10 },
  ],
  currency: 'EUR', variableSymbol: '20270001', total: 190.58, createdAt: 0, updatedAt: 0,
};

describe('UBL e-invoice', () => {
  const xml = buildUblInvoice(seller, doc);

  it('is well-formed XML with Peppol BIS 3.0 identifiers', () => {
    expect(XMLValidator.validate(xml)).toBe(true);
    expect(xml).toContain('urn:fdc:peppol.eu:2017:poacc:billing:3.0');
    expect(xml).toContain('<cbc:EndpointID schemeID="0245">1023456789</cbc:EndpointID>');
    expect(xml).toContain('&lt;Svetlo&gt;');
  });

  it('uses VAT category O without VAT identifiers (BR-O-02)', () => {
    expect(xml).toContain('<cbc:TaxExemptionReasonCode>VATEX-EU-O</cbc:TaxExemptionReasonCode>');
    expect(xml).not.toMatch(/<cbc:Percent>/);
    expect(xml).not.toMatch(/<cac:TaxScheme><cbc:ID>VAT<\/cbc:ID><\/cac:TaxScheme><\/cac:PartyTaxScheme>/);
  });

  it('keeps totals consistent and prices non-negative (BR-27)', () => {
    expect(xml).toContain('<cbc:PayableAmount currencyID="EUR">190.58</cbc:PayableAmount>');
    expect(xml).toContain('<cbc:InvoicedQuantity unitCode="LS">-1</cbc:InvoicedQuantity>');
    expect(xml).not.toMatch(/<cbc:PriceAmount currencyID="EUR">-/);
  });

  it('can be imported back as a received invoice', () => {
    const p = parseUbl(xml);
    expect(p.number).toBe('2027/0001');
    expect(p.total).toBe(190.58);
    expect(p.supplierIco).toBe('12345678');
    expect(p.supplierDic).toBe('1023456789');
    expect(p.lines).toHaveLength(3);
  });

  it('reports missing e-invoice data', () => {
    expect(validateForEInvoice(seller, doc)).toEqual([]);
    const w = validateForEInvoice({ ...seller, dic: '' }, { ...doc, customer: { ...doc.customer, dic: '', email: '' } });
    expect(w.map((x) => x.field)).toEqual(['seller.dic', 'customer.dic']);
  });

  it('rejects DTD / entity payloads (XXE)', () => {
    expect(() => parseUbl('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><Invoice>&e;</Invoice>')).toThrow();
  });
});
