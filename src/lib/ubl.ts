import type { BusinessProfile, SalesDocument } from './types';
import { lineTotal, round2 } from './money';
import { unitCode } from './units';

/**
 * UBL 2.1 invoice following Peppol BIS Billing 3.0 (EN 16931), which is the format of the Slovak
 * eFaktúra system from 1 January 2027.
 *
 * Our clients are NOT VAT payers, so every line uses VAT category "O" (not subject to VAT) with
 * exemption reason code VATEX-EU-O. Rule BR-O-02 forbids a seller/buyer VAT identifier on such an
 * invoice, so the seller is identified by DIČ as a tax registration identifier (BT-32), not as IČ DPH.
 * Electronic addresses use the Slovak Peppol scheme 0245 (DIČ).
 */
export const CUSTOMIZATION_ID = 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0';
export const PROFILE_ID = 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0';
export const SK_PEPPOL_SCHEME = '0245';

const esc = (s: string | undefined) =>
  (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // strip characters that are illegal in XML 1.0
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const amt = (n: number) => round2(n).toFixed(2);
const qty = (n: number) => String(Math.round(n * 10000) / 10000);

export interface UblWarning {
  field: string;
  message: string;
}

/** Checks the data the Peppol network needs. Returns human readable warnings (empty = ready to send). */
export function validateForEInvoice(seller: BusinessProfile, doc: SalesDocument): UblWarning[] {
  const w: UblWarning[] = [];
  if (!seller.dic) w.push({ field: 'seller.dic', message: 'Chýba vaše DIČ – je to vaša adresa v sieti Peppol (schéma 0245).' });
  if (!seller.ico) w.push({ field: 'seller.ico', message: 'Chýba vaše IČO.' });
  if (!seller.address.street || !seller.address.city) w.push({ field: 'seller.address', message: 'Chýba vaša adresa.' });
  if (!seller.iban) w.push({ field: 'seller.iban', message: 'Chýba IBAN pre platbu prevodom.' });
  if (!doc.customer.dic && !doc.customer.email)
    w.push({ field: 'customer.dic', message: 'Odberateľ nemá DIČ ani e-mail – nemá adresu v sieti Peppol.' });
  if (!doc.number) w.push({ field: 'number', message: 'Faktúra ešte nie je vystavená (nemá číslo).' });
  if (doc.type !== 'invoice') w.push({ field: 'type', message: 'E-faktúru je možné vytvoriť len z faktúry.' });
  return w;
}

function partyXml(tag: 'AccountingSupplierParty' | 'AccountingCustomerParty', p: {
  name: string; street: string; city: string; zip: string; country: string;
  ico?: string; dic?: string; email?: string; phone?: string; registry?: string;
}) {
  const endpoint = p.dic
    ? `<cbc:EndpointID schemeID="${SK_PEPPOL_SCHEME}">${esc(p.dic)}</cbc:EndpointID>`
    : p.email
      ? `<cbc:EndpointID schemeID="EM">${esc(p.email)}</cbc:EndpointID>`
      : '';
  return `
  <cac:${tag}>
    <cac:Party>
      ${endpoint}
      ${p.ico ? `<cac:PartyIdentification><cbc:ID>${esc(p.ico)}</cbc:ID></cac:PartyIdentification>` : ''}
      <cac:PartyName><cbc:Name>${esc(p.name)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${esc(p.street)}</cbc:StreetName>
        <cbc:CityName>${esc(p.city)}</cbc:CityName>
        <cbc:PostalZone>${esc(p.zip)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>${esc(p.country || 'SK')}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      ${tag === 'AccountingSupplierParty' && p.dic ? `<cac:PartyTaxScheme><cbc:CompanyID>${esc(p.dic)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>TAX</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${esc(p.name)}</cbc:RegistrationName>
        ${p.ico ? `<cbc:CompanyID>${esc(p.ico)}</cbc:CompanyID>` : ''}
        ${p.registry ? `<cbc:CompanyLegalForm>${esc(p.registry)}</cbc:CompanyLegalForm>` : ''}
      </cac:PartyLegalEntity>
      ${p.email || p.phone ? `<cac:Contact>${p.phone ? `<cbc:Telephone>${esc(p.phone)}</cbc:Telephone>` : ''}${p.email ? `<cbc:ElectronicMail>${esc(p.email)}</cbc:ElectronicMail>` : ''}</cac:Contact>` : ''}
    </cac:Party>
  </cac:${tag}>`;
}

export function buildUblInvoice(seller: BusinessProfile, doc: SalesDocument): string {
  const currency = doc.currency;
  const lines = doc.items.map((item, idx) => {
    const total = lineTotal(item);
    // BR-27: the item price must not be negative, so a discount line carries a negative quantity instead.
    const quantity = item.unitPrice < 0 ? -item.quantity : item.quantity;
    return `
  <cac:InvoiceLine>
    <cbc:ID>${idx + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${unitCode(item.unit)}">${qty(quantity)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${currency}">${amt(total)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${esc(item.description.slice(0, 200))}</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>O</cbc:ID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${currency}">${amt(Math.abs(item.unitPrice))}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`;
  });
  const sum = round2(doc.items.reduce((s, i) => s + lineTotal(i), 0));
  const note = [doc.note, 'Dodávateľ nie je platiteľom DPH.'].filter(Boolean).join(' ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>${CUSTOMIZATION_ID}</cbc:CustomizationID>
  <cbc:ProfileID>${PROFILE_ID}</cbc:ProfileID>
  <cbc:ID>${esc(doc.number)}</cbc:ID>
  <cbc:IssueDate>${doc.issueDate}</cbc:IssueDate>
  <cbc:DueDate>${doc.dueDate}</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note>${esc(note)}</cbc:Note>
  <cbc:DocumentCurrencyCode>${currency}</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>${esc(doc.variableSymbol || doc.number)}</cbc:BuyerReference>
  ${partyXml('AccountingSupplierParty', {
    name: seller.name, ...seller.address, ico: seller.ico, dic: seller.dic,
    email: seller.email, phone: seller.phone, registry: seller.registry,
  })}
  ${partyXml('AccountingCustomerParty', {
    name: doc.customer.name, ...doc.customer.address, ico: doc.customer.ico, dic: doc.customer.dic, email: doc.customer.email,
  })}
  <cac:Delivery><cbc:ActualDeliveryDate>${doc.deliveryDate}</cbc:ActualDeliveryDate></cac:Delivery>
  ${seller.iban ? `<cac:PaymentMeans>
    <cbc:PaymentMeansCode name="SEPA credit transfer">58</cbc:PaymentMeansCode>
    ${doc.variableSymbol ? `<cbc:PaymentID>${esc(doc.variableSymbol)}</cbc:PaymentID>` : ''}
    <cac:PayeeFinancialAccount>
      <cbc:ID>${esc(seller.iban)}</cbc:ID>
      <cbc:Name>${esc(seller.name)}</cbc:Name>
      ${seller.swift ? `<cac:FinancialInstitutionBranch><cbc:ID>${esc(seller.swift)}</cbc:ID></cac:FinancialInstitutionBranch>` : ''}
    </cac:PayeeFinancialAccount>
  </cac:PaymentMeans>` : ''}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${currency}">0.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${amt(sum)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">0.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>O</cbc:ID>
        <cbc:TaxExemptionReasonCode>VATEX-EU-O</cbc:TaxExemptionReasonCode>
        <cbc:TaxExemptionReason>Dodávateľ nie je platiteľom DPH</cbc:TaxExemptionReason>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${currency}">${amt(sum)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${currency}">${amt(sum)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${currency}">${amt(sum)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${currency}">${amt(sum)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${lines.join('')}
</Invoice>
`.replace(/\n\s*\n/g, '\n');
}
