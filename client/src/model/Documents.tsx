import { useRef, useState, type FormEvent } from 'react';
import { ApiError, api } from '../api';
import { Notice, Spinner } from '../components/ui';
import { fileSize, shortDate } from '../format';
import { useModelData } from './Home';
import { Icon, ScreenTitle, Section } from './ModelLayout';
import { StatusDot } from './parts';
import { DOCUMENT_CATEGORIES, type ModelDocument } from './types';

interface DocumentsData {
  documents: ModelDocument[];
  agent: { name: string; email: string };
  maxUploadMb: number;
}

const SHORT_LABEL: Record<string, string> = {
  identity: 'Passport or ID',
  right_to_work: 'Right to work',
  tax: 'Tax',
  contract: 'Contract',
  invoice: 'Receipt',
  polaroids: 'Polaroids',
  other: 'Other',
};

const categoryLabel = (value: string) => DOCUMENT_CATEGORIES.find((c) => c.value === value)?.label ?? value;

export function ModelDocuments() {
  const { data, error, reload } = useModelData<DocumentsData>('/model/documents');
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState('identity');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading" />;

  const agentFirst = data.agent.name.split(' ')[0];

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
        'x-document-title': categoryLabel(category),
        'x-file-name': file.name,
        ...(message.trim() ? { 'x-document-message': message.trim() } : {}),
      });
      setSent(`Sent to ${agentFirst}.`);
      setFile(null);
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
      <ScreenTitle title="Documents">Send anything {agentFirst} needs. Only you and the Genesis team can see it.</ScreenTitle>

      <form onSubmit={submit} className="gm-card p-5" noValidate>
        {formError ? (
          <div className="mb-4">
            <Notice tone="error">{formError}</Notice>
          </div>
        ) : null}
        {sent ? (
          <p className="mb-4 flex items-center gap-2 text-[0.88rem] text-gm-pos">
            <span className="[&_svg]:h-4 [&_svg]:w-4">{Icon.check}</span>
            {sent}
          </p>
        ) : null}

        <label
          htmlFor="doc-file"
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#d4d4d2] bg-gm-bg px-4 py-7 text-center transition hover:border-gm-ink"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gm-ink text-white">
            {file ? Icon.file : Icon.upload}
          </span>
          <span className="mt-3 max-w-full truncate text-[0.92rem] font-medium">{file ? file.name : 'Choose a file or take a photo'}</span>
          <span className="mt-0.5 text-[0.78rem] text-gm-mute">
            {file ? fileSize(file.size) : `PDF or photo, up to ${data.maxUploadMb} MB`}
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

        <p className="gm-field-label mt-5">What is it</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Document type">
          {DOCUMENT_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={category === c.value}
              onClick={() => setCategory(c.value)}
              className={`h-9 rounded-full border px-3.5 text-[0.82rem] font-medium transition ${
                category === c.value ? 'border-gm-ink bg-gm-ink text-white' : 'border-gm-line bg-gm-surface text-gm-soft'
              }`}
            >
              {SHORT_LABEL[c.value] ?? c.label}
            </button>
          ))}
        </div>

        <label htmlFor="doc-message" className="gm-field-label mt-5">
          Note for {agentFirst} <span className="font-normal text-gm-mute">(optional)</span>
        </label>
        <textarea
          id="doc-message"
          className="gm-input h-auto min-h-[5rem] py-3"
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />

        <button type="submit" className="gm-btn-dark mt-5 w-full" disabled={busy}>
          {busy ? 'Sending' : `Send to ${agentFirst}`}
        </button>
      </form>

      <Section title="Sent">
        {data.documents.length === 0 ? (
          <div className="gm-card px-5 py-8 text-center text-sm text-gm-soft">Nothing sent yet.</div>
        ) : (
          <ul className="gm-card divide-y divide-gm-line overflow-hidden">
            {data.documents.map((doc) => (
              <li key={doc.id} className="px-4 py-3.5">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gm-fill">{Icon.file}</span>
                  <a
                    href={`/api/model/documents/${doc.id}/file`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 flex-1"
                  >
                    <p className="truncate text-[0.92rem] font-medium">{doc.title}</p>
                    <p className="mt-0.5 text-[0.78rem] text-gm-mute">
                      {shortDate(doc.uploadedAt)} · {fileSize(doc.sizeBytes)}
                    </p>
                  </a>
                  <StatusDot status={doc.status} />
                </div>
                {doc.agentNote ? (
                  <p className="ml-[3.4rem] mt-2 rounded-xl bg-gm-fill px-3 py-2 text-[0.8rem] text-gm-soft">
                    <span className="font-medium text-gm-ink">{data.agent.name.split(' ')[0]}:</span> {doc.agentNote}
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
