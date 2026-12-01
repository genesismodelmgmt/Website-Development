import { useEffect, useState } from 'react';
import { ApiError, api } from '../api';
import { EmptyState, Notice, PageHeading, Spinner } from '../components/ui';
import { Pill } from '../model/parts';
import { dateTime, longDate, money } from '../format';
import type { Job, ModelDocument } from '../model/types';
import { DOCUMENT_CATEGORIES } from '../model/types';

interface DeskData {
  awaitingSignOff: Array<Job & { modelName: string }>;
  documents: Array<ModelDocument & { modelName: string }>;
  clearingHours: number;
}

/** The agency side of the model app: sign jobs off and read what models send in. */
export function ModelDesk() {
  const [data, setData] = useState<DeskData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = () =>
    api
      .get<DeskData>('/admin/models')
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the model desk.'));

  useEffect(() => {
    void load();
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading model desk" />;

  const complete = async (job: DeskData['awaitingSignOff'][number]) => {
    await api.post(`/admin/models/jobs/${job.id}/complete`);
    setNotice(`${job.reference} signed off. ${money(job.netFeePence, true)} will be in ${job.modelName}'s balance within ${data.clearingHours} hours.`);
    await load();
  };

  const review = async (doc: ModelDocument, status: 'reviewed' | 'needs_attention') => {
    const note = status === 'needs_attention' ? window.prompt('What does the model need to do?') ?? undefined : undefined;
    await api.post(`/admin/models/documents/${doc.id}/review`, { status, note });
    await load();
  };

  return (
    <>
      <PageHeading
        eyebrow="Genesis staff"
        title="Model desk"
        description={`Signing a job off credits the model's fee after commission. It clears to their balance ${data.clearingHours} hours later and they can withdraw it instantly.`}
      />

      {notice ? (
        <div className="mb-6">
          <Notice>{notice}</Notice>
        </div>
      ) : null}

      <h2 className="mb-4 font-display text-2xl text-ink">Jobs awaiting sign-off</h2>
      {data.awaitingSignOff.length === 0 ? (
        <EmptyState title="Nothing to sign off" description="Confirmed jobs appear here from their first day." />
      ) : (
        <ul className="card divide-y divide-rule">
          {data.awaitingSignOff.map((job) => (
            <li key={job.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="label-caps">
                  {job.reference} · {longDate(job.startDate)}
                </p>
                <p className="mt-1 font-medium text-ink">
                  {job.modelName}, {job.clientName}
                </p>
                <p className="text-sm text-ink-soft">
                  {job.title} · {money(job.netFeePence, true)} to the model
                </p>
              </div>
              <button type="button" className="btn-primary" onClick={() => complete(job)}>
                Sign off job
              </button>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-4 mt-12 font-display text-2xl text-ink">Documents from models</h2>
      {data.documents.length === 0 ? (
        <EmptyState title="No documents yet" description="Anything a model uploads in the app lands here." />
      ) : (
        <ul className="card divide-y divide-rule">
          {data.documents.map((doc) => (
            <li key={doc.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="label-caps">
                  {doc.modelName} · {DOCUMENT_CATEGORIES.find((c) => c.value === doc.category)?.label ?? doc.category}
                </p>
                <a
                  className="mt-1 block font-medium text-ink underline-offset-2 hover:underline"
                  href={`/api/admin/models/documents/${doc.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {doc.title}
                </a>
                <p className="text-xs text-ink-faint">{dateTime(doc.uploadedAt)}</p>
                {doc.message ? <p className="mt-1 text-sm text-ink-soft">{doc.message}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                <Pill status={doc.status} label={{ received: 'New', reviewed: 'Checked', needs_attention: 'Asked for more' }[doc.status]} />
                {doc.status !== 'reviewed' ? (
                  <button type="button" className="btn-ghost" onClick={() => review(doc, 'reviewed')}>
                    Mark checked
                  </button>
                ) : null}
                {doc.status === 'received' ? (
                  <button type="button" className="btn-ghost" onClick={() => review(doc, 'needs_attention')}>
                    Ask for more
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
