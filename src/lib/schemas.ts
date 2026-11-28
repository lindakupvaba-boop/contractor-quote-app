import { z } from 'zod';
import { EXPENSE_CATEGORIES } from './types';

const str = (max: number) => z.string().trim().max(max);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Dátum musí byť vo formáte RRRR-MM-DD');
const amount = z.coerce.number().finite().min(-1_000_000_000).max(1_000_000_000);

export const addressSchema = z.object({
  street: str(200).default(''),
  city: str(100).default(''),
  zip: str(20).default(''),
  country: z.string().trim().toUpperCase().length(2).default('SK'),
});

const ico = str(12).regex(/^[0-9 ]*$/, 'IČO obsahuje len číslice').transform((s) => s.replace(/\s/g, ''));
const dic = str(14).regex(/^[0-9 ]*$/, 'DIČ obsahuje len číslice').transform((s) => s.replace(/\s/g, ''));
const iban = str(42).transform((s) => s.replace(/\s/g, '').toUpperCase()).refine((s) => s === '' || isValidIban(s), 'Neplatný IBAN');

export const businessSchema = z.object({
  name: str(200).min(1, 'Zadajte obchodné meno'),
  address: addressSchema,
  ico: ico.default(''),
  dic: dic.default(''),
  icDph: str(14).optional(),
  vatPayer: z.boolean().default(false),
  registry: str(300).default(''),
  iban: iban.default(''),
  swift: str(11).optional(),
  email: z.union([z.literal(''), z.email()]).optional(),
  phone: str(30).optional(),
  web: str(200).optional(),
});

export const partySchema = z.object({
  name: str(200).min(1, 'Zadajte odberateľa'),
  address: addressSchema,
  ico: ico.optional(),
  dic: dic.optional(),
  icDph: str(14).optional(),
  email: z.union([z.literal(''), z.email()]).optional(),
});

export const lineItemSchema = z.object({
  description: str(500).min(1),
  quantity: amount,
  unit: str(10).default('ks'),
  unitPrice: amount,
  estimated: z.boolean().optional(),
});

export const documentInputSchema = z.object({
  type: z.enum(['quote', 'invoice']),
  issueDate: isoDate,
  deliveryDate: isoDate,
  dueDate: isoDate,
  validUntil: isoDate.optional(),
  customer: partySchema,
  items: z.array(lineItemSchema).min(1, 'Pridajte aspoň jednu položku').max(200),
  currency: z.enum(['EUR', 'CZK']).default('EUR'),
  note: str(2000).optional(),
  inclusions: z.array(str(300)).max(30).optional(),
  exclusions: z.array(str(300)).max(30).optional(),
});

export const expenseInputSchema = z.object({
  supplierName: str(200).min(1, 'Zadajte dodávateľa'),
  supplierIco: str(12).optional(),
  supplierDic: str(14).optional(),
  documentNumber: str(100).optional(),
  ekasaId: str(100).optional(),
  issueDate: isoDate,
  total: amount,
  vatAmount: amount.optional(),
  currency: z.enum(['EUR', 'CZK']).default('EUR'),
  category: z.enum(EXPENSE_CATEGORIES).default('other'),
  description: str(500).optional(),
  paymentMethod: z.enum(['cash', 'card', 'transfer']).optional(),
});

export const passwordSchema = z
  .string()
  .min(10, 'Heslo musí mať aspoň 10 znakov')
  .max(128)
  .refine((p) => /[a-zA-Z]/.test(p) && /\d/.test(p), 'Heslo musí obsahovať písmená aj číslice');

/** ISO 13616 mod-97 check. */
export function isValidIban(iban: string): boolean {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of numeric) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}
