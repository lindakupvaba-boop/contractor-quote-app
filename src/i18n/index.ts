import 'server-only';
import { cookies } from 'next/headers';
import { sk, type Dict } from './sk';
import { cs } from './cs';
import type { Locale } from '@/lib/types';

export const dictionaries: Record<Locale, Dict> = { sk, cs };
export type { Dict };

/** Locale: logged-in user preference → cookie → Slovak. */
export async function getLocale(preferred?: Locale): Promise<Locale> {
  if (preferred === 'sk' || preferred === 'cs') return preferred;
  const c = (await cookies()).get('lang')?.value;
  return c === 'cs' ? 'cs' : 'sk';
}

export async function getDict(preferred?: Locale) {
  const locale = await getLocale(preferred);
  return { locale, t: dictionaries[locale] };
}
