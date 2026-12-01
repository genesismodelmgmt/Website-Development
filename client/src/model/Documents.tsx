import { useRef, useState, type FormEvent } from 'react';
import { ApiError, api } from '../api';
import { Notice, Spinner } from '../components/ui';
import { fileSize, shortDate } from '../format';
import { useModelData } from './Home';
import { ScreenTitle, Section } from './ModelLayout';
import { Pill } from './parts';
import { DOCUMENT_CATEGORIES, type ModelDocument } from './types';

interface DocumentsData {
  documents: ModelDocument[];
  agent: { name: string; email: string };
  maxUploadMb: number;
}

const categoryLabel = (value: string) => DOCUMENT_CATEGORIES.find((c) => c.value === value)?.label ?? value;

const STATUS_LABEL: Record<ModelDocument['status'], string> = {
  received: 'With your agent',
  reviewed: 'Checked',
  needs_attention: 'Action needed',
};

export function ModelDocuments() {
  const { data, error, reload } = useModelData<DocumentsData>('/model/documents');
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState('identity');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading documents" />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      setFormError('Choose a file or take a photo.');
      return;
    }
    if (file.size > data.maxUploadMb * 1024 * 1024) {
      setFormError(`That file is over ${data.maxUploadMb} MB.`);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await api.upload('/model/documents', file, {
        'x-document-category': category,
        'x-document-title': title.trim() || categoryLabel(category),
        'x-file-name': file.name,
        ...(message.trim() ? { 'x-document-message': message.trim() } : {}),
      });
      setSent(`${title.trim() || categoryLabel(category)} sent to ${data.agent.name}.`);
      setFile(null);
      setTitle('');
      setMessage('');
      if (fileInput.current) fileInput.current.value = '';
      await reload();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'The upload did not go through. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ScreenTitle eyebrow={`To ${data.agent.name}`} title="Documents">
        Send your agent anything they need: ID, right to work, tax letters, signed contracts, receipts. Only you and
        the Genesis team can see what you upload.
      </ScreenTitle>

      {sent ? (
        <div className="mb-4">
          <Notice>{sent}</Notice>
        </div>
      ) : null}

      <form onSubmit={submit} className="card space-y-4 p-5" noValidate>
        {formError ? <Notice tone="error">{formError}</Notice> : null}

        <div>
          <label htmlFor="doc-file" className="label-caps mb-1.5 block">
            File
          </label>
          <label
            htmlFor="doc-file"
            className="flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-rule bg-bone px-4 py-6 text-center transition hover:border-brass"
          >
            <span className="text-sm font-medium text-ink">{file ? file.name : 'Choose a file or take a photo'}</span>
            <span className="mt-1 text-xs text-ink-faint">
              {file ? fileSize(file.size) : `PDF, JPEG, PNG or HEIC, up to ${data.maxUploadMb} MB`}
            </span>
          </label>
          <input
            ref={fileInput}
            id="doc-file"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/heic,image/webp"
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setSent(null);
            }}
          />
        </div>

        <div>
          <label htmlFor="doc-category" className="label-caps mb-1.5 block">
            What is it
          </label>
          <select id="doc-category" className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="doc-title" className="label-caps mb-1.5 block">
            Name <span className="normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <input
            id="doc-title"
            className="field"
            placeholder={categoryLabel(category)}
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="doc-message" className="label-caps mb-1.5 block">
            Note to your agent <span className="normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <textarea
            id="doc-message"
            className="field min-h-20"
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Sending' : `Send to ${data.agent.name.split(' ')[0]}`}
        </button>
      </form>

      <Section title="Sent">
        {data.documents.length === 0 ? (
          <div className="card px-5 py-8 text-center text-sm text-ink-soft">Nothing sent yet.</div>
        ) : (
          <ul className="card divide-y divide-rule">
            {data.documents.map((doc) => (
              <li key={doc.id} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <a
                      href={`/api/model/documents/${doc.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate text-sm font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {doc.title}
                    </a>
                    <p className="mt-0.5 text-[0.68rem] uppercase tracking-[0.1em] text-ink-faint">
                      {categoryLabel(doc.category)} · {shortDate(doc.uploadedAt)} · {fileSize(doc.sizeBytes)}
                    </p>
                  </div>
                  <Pill status={doc.status} label={STATUS_LABEL[doc.status]} />
                </div>
                {doc.agentNote ? (
                  <p className="mt-2 rounded-sm bg-bone px-3 py-2 text-xs text-ink-soft">
                    <span className="font-semibold text-ink">{data.agent.name}:</span> {doc.agentNote}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
