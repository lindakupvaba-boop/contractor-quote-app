import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { ExportList } from '@/components/export-list';
import { YearSelect } from '@/components/year-select';
import { yearOptions } from '@/lib/years';

export default async function ExportsPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const user = await requireClient();
  const { t } = await getDict(user.locale);
  const year = Number((await searchParams).year) || new Date().getFullYear();
  return (
    <div className="page page-narrow">
      <div className="page-header">
        <div><h1>{t.exports.title}</h1><p className="sub">{t.exports.help}</p></div>
        <YearSelect years={yearOptions()} value={year} />
      </div>
      <ExportList t={t} year={year} />
    </div>
  );
}
