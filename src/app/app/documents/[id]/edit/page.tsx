import { notFound, redirect } from 'next/navigation';
import { requireClient } from '@/lib/session';
import { getDict } from '@/i18n';
import { getDocument } from '@/lib/repo';
import { knownCustomers } from '@/lib/customers';
import { env } from '@/lib/env';
import { DocumentEditor } from '@/components/document-editor';

export default async function EditDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireClient();
  const { t } = await getDict(user.locale);
  const { id } = await params;
  const doc = await getDocument(user.uid, id).catch(() => null);
  if (!doc) notFound();
  if (doc.status !== 'draft') redirect(`/app/documents/${id}`);
  const customers = await knownCustomers(user.uid);
  return (
    <div className="page">
      <div className="page-header"><div><h1>{t.common.edit}: {doc.type === 'quote' ? t.docs.quote : t.docs.invoice}</h1></div></div>
      <DocumentEditor type={doc.type} existing={doc} customers={customers} aiEnabled={!!env.ai.apiKey} />
    </div>
  );
}
