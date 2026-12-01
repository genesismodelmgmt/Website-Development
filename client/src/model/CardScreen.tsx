import { useState } from 'react';
import { ApiError, api } from '../api';
import { useAuth } from '../auth';
import { Notice, Spinner } from '../components/ui';
import { longDate, pence, whenLabel } from '../format';
import { useModelData } from './Home';
import { ScreenTitle, Section } from './ModelLayout';
import { EntryRow, GenesisCardFace } from './parts';
import type { Card, Entry, Provider } from './types';

interface CardData {
  card: Card | null;
  balancePence: number;
  entries: Entry[];
  provider: Provider;
}

/** Apple's artwork rules ask for their badge in production; this is the layout it slots into. */
function AppleWalletButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-black text-white transition hover:bg-neutral-800 disabled:opacity-60"
    >
      <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden>
        <rect x="0.5" y="0.5" width="27" height="19" rx="3" fill="#fff" />
        <rect x="0.5" y="3" width="27" height="4" fill="#34a853" />
        <rect x="0.5" y="6" width="27" height="4" fill="#fbbc04" />
        <rect x="0.5" y="9" width="27" height="4" fill="#ea4335" />
        <rect x="0.5" y="12" width="27" height="7.5" rx="3" fill="#1a1a1a" />
      </svg>
      <span className="text-[0.95rem] font-medium tracking-tight">{busy ? 'Adding' : 'Add to Apple Wallet'}</span>
    </button>
  );
}

export function ModelCard() {
  const { user } = useAuth();
  const { data, error, setData, reload } = useModelData<CardData>('/model/card');
  const [busy, setBusy] = useState<'wallet' | 'freeze' | 'issue' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading card" />;

  const run = async (kind: 'wallet' | 'freeze' | 'issue', fn: () => Promise<void>) => {
    setBusy(kind);
    setActionError(null);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'That did not work. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const { card } = data;

  if (!card) {
    return (
      <>
        <ScreenTitle eyebrow="Genesis card" title="Your card">
          A Genesis Visa debit card, loaded with {pence(100_000)} and topped up with {pence(5_000)} every week.
        </ScreenTitle>
        {actionError ? <Notice tone="error">{actionError}</Notice> : null}
        <button
          type="button"
          className="btn-primary w-full"
          disabled={busy === 'issue'}
          onClick={() =>
            run('issue', async () => {
              await api.post('/model/card/issue');
              await reload();
            })
          }
        >
          {busy === 'issue' ? 'Issuing' : 'Get my card'}
        </button>
      </>
    );
  }

  const addToWallet = () =>
    run('wallet', async () => {
      const result = await api.post<{ card: Card; live: boolean }>('/model/card/apple-wallet');
      setData({ ...data, card: result.card });
      setMessage(
        result.live
          ? 'Your Genesis card is in Apple Wallet.'
          : 'Added in test mode. In the iPhone app this step opens Apple Wallet directly.',
      );
    });

  const toggleFreeze = () =>
    run('freeze', async () => {
      const result = await api.post<{ card: Card }>('/model/card/freeze', { frozen: card.status !== 'frozen' });
      setData({ ...data, card: result.card });
      setMessage(result.card.status === 'frozen' ? 'Card frozen. Payments will be declined until you unfreeze it.' : 'Card unfrozen.');
    });

  return (
    <>
      <ScreenTitle eyebrow="Genesis card" title={pence(data.balancePence)}>
        Card balance. Next top-up of {pence(card.weeklyTopupPence)} {whenLabel(card.nextTopupAt)}.
      </ScreenTitle>

      <GenesisCardFace card={card} name={user?.fullName ?? ''} />

      <div className="mt-5 space-y-3">
        {message ? <Notice>{message}</Notice> : null}
        {actionError ? <Notice tone="error">{actionError}</Notice> : null}

        {card.appleWalletAddedAt ? (
          <div className="flex h-12 items-center justify-center gap-2 rounded-xl border border-rule bg-paper text-sm text-ink">
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden />
            In Apple Wallet since {longDate(card.appleWalletAddedAt)}
          </div>
        ) : (
          <AppleWalletButton onClick={addToWallet} busy={busy === 'wallet'} />
        )}

        <button type="button" className="btn-ghost w-full" onClick={toggleFreeze} disabled={busy === 'freeze'}>
          {card.status === 'frozen' ? 'Unfreeze card' : 'Freeze card'}
        </button>
      </div>

      <Section title="How your card works">
        <dl className="card divide-y divide-rule text-sm">
          <div className="flex justify-between px-4 py-3">
            <dt className="text-ink-faint">Loaded on issue</dt>
            <dd className="text-ink">{pence(card.openingBalancePence)}</dd>
          </div>
          <div className="flex justify-between px-4 py-3">
            <dt className="text-ink-faint">Weekly top-up</dt>
            <dd className="text-ink">{pence(card.weeklyTopupPence)} every week</dd>
          </div>
          <div className="flex justify-between px-4 py-3">
            <dt className="text-ink-faint">Issued</dt>
            <dd className="text-ink">{longDate(card.issuedAt)}</dd>
          </div>
          <div className="flex justify-between px-4 py-3">
            <dt className="text-ink-faint">Issued by</dt>
            <dd className="text-ink">
              {data.provider.name}
              {data.provider.mode === 'test' ? ' (test mode)' : ''}
            </dd>
          </div>
        </dl>
      </Section>

      <Section title="Card activity">
        {data.entries.length === 0 ? (
          <div className="card px-5 py-8 text-center text-sm text-ink-soft">No card activity yet.</div>
        ) : (
          <ul className="card divide-y divide-rule">
            {data.entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
