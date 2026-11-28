import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { knownCustomers } from '@/lib/customers';
import { env } from '@/lib/env';
import { DocumentEditor } from '@/components/document-editor';

export default async function NewDocumentPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await requireClient();
  const { t } = await getDict(user.locale);
  const type = (await searchParams).type === 'quote' ? 'quote' : 'invoice';
  const customers = await knownCustomers(user.uid);
  return (
    <div className="page">
      <div className="page-header"><div><h1>{type === 'quote' ? t.docs.newQuote : t.docs.newInvoice}</h1></div></div>
      <DocumentEditor type={type} customers={customers} aiEnabled={!!env.ai.apiKey} />
    </div>
  );
}
