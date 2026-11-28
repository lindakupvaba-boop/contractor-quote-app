export type Role = 'admin' | 'client';
export type Locale = 'sk' | 'cs';
export type Theme = 'light' | 'dark';

export interface Address {
  street: string;
  city: string;
  zip: string;
  country: string; // ISO 3166-1 alpha-2, default SK
}

/** Business identity of a client (živnostník) – printed on every document. */
export interface BusinessProfile {
  name: string; // obchodné meno, napr. "Ján Novák – Elektro"
  address: Address;
  ico: string;
  dic: string;
  icDph?: string; // only if the client becomes a VAT payer later
  vatPayer: boolean; // false = neplatiteľ DPH
  registry: string; // napr. "Živnostenský register OÚ Žilina, č. 580-12345"
  iban: string;
  swift?: string;
  email?: string;
  phone?: string;
  web?: string;
  logoText?: string;
}

export interface UserDoc {
  email: string;
  name: string;
  role: Role;
  status: 'active' | 'disabled';
  locale: Locale;
  theme: Theme;
  createdAt: number;
  lastLoginAt?: number;
  business?: BusinessProfile;
  totp?: { enabled: boolean; secretEnc?: string; pendingSecretEnc?: string };
  stats?: { documents?: number; invoices?: number; expenses?: number; lastActivityAt?: number };
  notes?: string; // admin-only internal note
}

export type DocType = 'quote' | 'invoice';
export type DocStatus = 'draft' | 'issued' | 'paid' | 'cancelled';

export interface LineItem {
  description: string;
  quantity: number;
  unit: string; // ks, hod, m2, m, bm, kg, km, paušál, deň
  unitPrice: number; // EUR, without VAT
  estimated?: boolean; // price suggested by AI, must be checked
}

export interface Party {
  name: string;
  address: Address;
  ico?: string;
  dic?: string;
  icDph?: string;
  email?: string;
}

export interface SalesDocument {
  id: string;
  type: DocType;
  number: string; // final number, empty while draft
  status: DocStatus;
  issueDate: string; // YYYY-MM-DD
  deliveryDate: string; // dátum dodania / uskutočnenia účtovného prípadu
  dueDate: string;
  validUntil?: string; // quotes only
  customer: Party;
  items: LineItem[];
  currency: 'EUR' | 'CZK';
  variableSymbol?: string;
  note?: string;
  inclusions?: string[];
  exclusions?: string[];
  sourceQuoteId?: string;
  paidAt?: string;
  total: number;
  createdAt: number;
  updatedAt: number;
}

export type ExpenseSource = 'photo' | 'pdf' | 'xml' | 'manual';
export type ExpenseStatus = 'processing' | 'review' | 'confirmed';

export const EXPENSE_CATEGORIES = [
  'material',
  'tools',
  'fuel',
  'transport',
  'phone',
  'rent',
  'services',
  'insurance',
  'office',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  source: ExpenseSource;
  status: ExpenseStatus;
  supplierName: string;
  supplierIco?: string;
  supplierDic?: string;
  documentNumber?: string;
  ekasaId?: string;
  issueDate: string;
  total: number;
  vatAmount?: number;
  currency: 'EUR' | 'CZK';
  category: ExpenseCategory;
  description?: string;
  paymentMethod?: 'cash' | 'card' | 'transfer';
  file?: { path: string; name: string; mime: string; size: number };
  aiConfidence?: 'high' | 'medium' | 'low';
  createdAt: number;
  updatedAt: number;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
  landing?: string;
  createdAt: number;
  status: 'new' | 'contacted' | 'converted' | 'rejected';
}

export interface AuditEntry {
  at: number;
  actor: string; // uid or 'anonymous'
  actorEmail?: string;
  action: string;
  target?: string;
  meta?: Record<string, string | number | boolean>;
  ip?: string;
}
