import { formatMoney } from '@/lib/money';
import type { Dict } from '@/i18n/sk';

/** Slovak VAT registration thresholds valid since 1 January 2025 (§ 4 zákona č. 222/2004 Z. z.). */
export const VAT_THRESHOLD = 50_000;
export const VAT_THRESHOLD_IMMEDIATE = 62_500;

export function VatThreshold({ turnover, t, locale }: { turnover: number; t: Dict; locale: string }) {
  const pct = Math.min(100, (turnover / VAT_THRESHOLD) * 100);
  const tone = turnover >= VAT_THRESHOLD ? 'danger' : pct >= 80 ? 'warn' : '';
  const label = turnover >= VAT_THRESHOLD ? t.dashboard.vatOver : pct >= 80 ? t.dashboard.vatWarn : t.dashboard.vatOk;
  return (
    <div className="card card-body stack-sm">
      <div className="row-between">
        <h2>{t.dashboard.vatTitle}</h2>
        <span className={`badge ${tone === 'danger' ? 'badge-danger' : tone === 'warn' ? 'badge-warn' : 'badge-ok'}`}>{label}</span>
      </div>
      <div className="row-between small">
        <span className="num"><strong>{formatMoney(turnover, 'EUR', locale)}</strong> / {formatMoney(VAT_THRESHOLD, 'EUR', locale)}</span>
        <span className="muted num">{Math.round(pct)} %</span>
      </div>
      <div className={`progress ${tone}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
      <p className="small muted">{t.dashboard.vatHelp}</p>
    </div>
  );
}
