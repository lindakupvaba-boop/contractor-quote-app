import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import type { DocStatus, DocType, ExpenseStatus } from '@/lib/types';
import type { Dict } from '@/i18n/sk';

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'danger' | 'ok'; title?: string; children?: React.ReactNode }) {
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'danger' ? XCircle : tone === 'ok' ? CheckCircle2 : Info;
  return (
    <div className={`notice notice-${tone}`} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon aria-hidden />
      <div>
        {title && <strong>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

export const Spinner = ({ size = 18 }: { size?: number }) => <Loader2 className="spin" width={size} height={size} aria-hidden />;

export function DocStatusBadge({ status, type, t, overdue }: { status: DocStatus; type: DocType; t: Dict; overdue?: boolean }) {
  const label = type === 'invoice' ? t.docs.status[status] : t.docs.quoteStatus[status];
  if (overdue) return <span className="badge badge-danger">{t.dashboard.overdue}</span>;
  const cls = status === 'paid' ? 'badge-ok' : status === 'issued' ? (type === 'invoice' ? 'badge-warn' : 'badge-info') : status === 'cancelled' ? 'badge-danger' : '';
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function ExpenseStatusBadge({ status, t }: { status: ExpenseStatus; t: Dict }) {
  const cls = status === 'confirmed' ? 'badge-ok' : status === 'review' ? 'badge-warn' : 'badge-info';
  return <span className={`badge ${cls}`}>{t.expenses.status[status]}</span>;
}

export function Empty({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <p>{children}</p>
    </div>
  );
}
