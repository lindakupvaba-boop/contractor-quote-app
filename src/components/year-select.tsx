'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useI18n } from './i18n';

export function YearSelect({ years, value }: { years: number[]; value: number }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const { t } = useI18n();
  return (
    <label className="row small">
      <span className="muted">{t.common.year}</span>
      <select
        className="select"
        style={{ width: 'auto', minHeight: 36 }}
        value={value}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          p.set('year', e.target.value);
          router.push(`${path}?${p.toString()}`);
        }}
      >
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </label>
  );
}
