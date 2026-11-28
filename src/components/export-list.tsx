import { FileArchive, FileCode2, FileSpreadsheet } from 'lucide-react';
import type { Dict } from '@/i18n/sk';

export function ExportList({ t, year, uid }: { t: Dict; year: number; uid?: string }) {
  const q = `?year=${year}${uid ? `&uid=${encodeURIComponent(uid)}` : ''}`;
  const rows = [
    { href: `/api/export/ledger.csv${q}`, title: t.exports.ledger, help: t.exports.ledgerHelp, icon: <FileSpreadsheet aria-hidden /> },
    { href: `/api/export/invoices.csv${q}`, title: t.exports.invoices, help: t.exports.invoicesHelp, icon: <FileSpreadsheet aria-hidden /> },
    { href: `/api/export/expenses.csv${q}`, title: t.exports.expenses, help: t.exports.expensesHelp, icon: <FileSpreadsheet aria-hidden /> },
    { href: `/api/export/invoices-xml.zip${q}`, title: t.exports.xmlZip, help: t.exports.xmlZipHelp, icon: <FileCode2 aria-hidden /> },
    { href: `/api/export/invoices-pdf.zip${q}`, title: t.exports.pdfZip, help: t.exports.pdfZipHelp, icon: <FileArchive aria-hidden /> },
  ];
  return (
    <div className="card">
      <table className="table responsive">
        <tbody>
          {rows.map((r) => (
            <tr key={r.href}>
              <td className="primary">
                <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                  <span className="feature-icon" style={{ margin: 0 }}>{r.icon}</span>
                  <div><strong>{r.title}</strong><div className="small muted">{r.help}</div></div>
                </div>
              </td>
              <td className="right" style={{ width: 1 }}><a href={r.href} className="btn btn-sm">{t.common.download}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
