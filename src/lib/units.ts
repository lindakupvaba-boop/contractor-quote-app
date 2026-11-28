/** Units used by craftsmen, mapped to UN/ECE Recommendation 20 codes required by EN 16931 (BT-130). */
export const UNITS: { value: string; code: string }[] = [
  { value: 'ks', code: 'H87' },
  { value: 'hod', code: 'HUR' },
  { value: 'deň', code: 'DAY' },
  { value: 'm', code: 'MTR' },
  { value: 'bm', code: 'MTR' },
  { value: 'm²', code: 'MTK' },
  { value: 'm³', code: 'MTQ' },
  { value: 'kg', code: 'KGM' },
  { value: 't', code: 'TNE' },
  { value: 'l', code: 'LTR' },
  { value: 'km', code: 'KMT' },
  { value: 'bal', code: 'XPK' },
  { value: 'súb', code: 'SET' },
  { value: 'paušál', code: 'LS' },
];

const ALIASES: Record<string, string> = {
  m2: 'm²', 'm^2': 'm²', m3: 'm³', 'm^3': 'm³', h: 'hod', hodina: 'hod', hodiny: 'hod', hod: 'hod',
  kus: 'ks', kusy: 'ks', ks: 'ks', den: 'deň', dni: 'deň', dní: 'deň', pausal: 'paušál', paušál: 'paušál',
  balenie: 'bal', sada: 'súb', súbor: 'súb', liter: 'l', litre: 'l',
};

export function normalizeUnit(u: string | undefined): string {
  if (!u) return 'ks';
  const t = u.trim().toLowerCase().replace(/\.$/, '');
  if (UNITS.some((x) => x.value === t)) return t;
  return ALIASES[t] ?? 'ks';
}

export const unitCode = (u: string) => UNITS.find((x) => x.value === u)?.code ?? 'C62';
