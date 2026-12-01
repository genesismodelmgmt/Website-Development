import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api';
import { useAuth } from '../auth';
import { Notice, Spinner } from '../components/ui';
import { dayLabel, longDate, pence } from '../format';
import { LiveMark, useModelData } from './Home';
import { Icon, ScreenTitle, Section } from './ModelLayout';
import { Amount, EntryRow, GenesisCardFace } from './parts';
import type { Card, Entry, Provider } from './types';

interface CardData {
  card: Card | null;
  balancePence: number;
  entries: Entry[];
  issuer: string;
  provider: Provider;
}

function WalletGlyph() {
  return (
    <svg viewBox="0 0 26 20" className="h-[18px] w-[24px]" aria-hidden>
      <rect x="0.5" y="0.5" width="25" height="19" rx="3.5" fill="#fff" />
      <rect x="0.5" y="3.5" width="25" height="4" fill="#d9d9d9" />
      <rect x="0.5" y="7" width="25" height="4" fill="#a6a6a6" />
      <rect x="0.5" y="10.5" width="25" height="9" rx="3.5" fill="#3a3a3a" />
    </svg>
  );
}

function SettingRow({ label, children, hint }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div>
        <p className="text-[0.92rem]">{label}</p>
        {hint ? <p className="mt-0.5 text-[0.78rem] text-gm-mute">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

function Toggle({ on, onChange, label, busy }: { on: boolean; onChange: () => void; label: string; busy: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={onChange}
      className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition ${on ? 'bg-gm-ink' : 'bg-gm-line'}`}
    >
      <span
        className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[23px]' : 'left-[3px]'}`}
      />
    </button>
  );
}

export function ModelCard() {
  const { user } = useAuth();
  const { data, error, setData, reload } = useModelData<CardData>('/model/card');
  const [busy, setBusy] = useState<'wallet' | 'freeze' | 'issue' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading" />;

  const run = async (kind: 'wallet' | 'freeze' | 'issue', fn: () => Promise<void>) => {
    setBusy(kind);
    setActionError(null);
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
        <ScreenTitle title="Expenses card">
          A Genesis Visa expenses card, loaded from day one, with a weekly allowance on top.
        </ScreenTitle>
        {actionError ? <Notice tone="error">{actionError}</Notice> : null}
        <button
          type="button"
          className="gm-btn-dark w-full"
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
      const result = await api.post<{ card: Card }>('/model/card/apple-wallet');
      setData({ ...data, card: result.card });
    });

  const toggleFreeze = () =>
    run('freeze', async () => {
      const result = await api.post<{ card: Card }>('/model/card/freeze', { frozen: card.status !== 'frozen' });
      setData({ ...data, card: result.card });
    });

  return (
    <>
      <div className="flex items-end justify-between">
        <ScreenTitle title="Expenses card" />
        <div className="mb-7">
          <LiveMark tone="light" />
        </div>
      </div>

      <GenesisCardFace card={card} name={user?.fullName ?? ''} />

      <div className="mt-6 flex items-end justify-between px-1">
        <div>
          <p className="text-[0.8rem] text-gm-mute">Card balance</p>
          <Amount value={data.balancePence} className="block text-[2.6rem] leading-none" />
        </div>
        <p className="pb-1 text-right text-[0.8rem] text-gm-mute">
          +{pence(card.weeklyTopupPence)}
          <br />
          on {dayLabel(card.nextTopupAt)}
        </p>
      </div>

      <div className="mt-6 space-y-3">
        {actionError ? <Notice tone="error">{actionError}</Notice> : null}
        <Link to="/app/card/statement" className="gm-btn-line w-full">
          View statement
        </Link>
        {card.appleWalletAddedAt ? (
          <div className="flex h-12 items-center justify-center gap-2.5 rounded-full border border-gm-line bg-gm-surface text-[0.92rem]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gm-pos text-white [&_svg]:h-3.5 [&_svg]:w-3.5">
              {Icon.check}
            </span>
            In Apple Wallet
          </div>
        ) : (
          <button
            type="button"
            onClick={addToWallet}
            disabled={busy === 'wallet'}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-black text-[0.95rem] font-medium text-white transition active:scale-[0.98] disabled:opacity-60"
          >
            <WalletGlyph />
            {busy === 'wallet' ? 'Adding' : 'Add to Apple Wallet'}
          </button>
        )}
      </div>

      <div className="gm-card mt-6 divide-y divide-gm-line">
        <SettingRow label="Freeze card" hint={card.status === 'frozen' ? 'Payments are declined' : 'Pause payments instantly'}>
          <Toggle on={card.status === 'frozen'} onChange={toggleFreeze} label="Freeze card" busy={busy === 'freeze'} />
        </SettingRow>
        <SettingRow label="Weekly allowance">
          <span className="text-[0.92rem] tabular-nums text-gm-soft">{pence(card.weeklyTopupPence)}</span>
        </SettingRow>
        {data.issuer ? (
          <SettingRow label="Issued by" hint="Genesis business expenses programme">
            <span className="text-[0.92rem] text-gm-soft">{data.issuer}</span>
          </SettingRow>
        ) : null}
        <SettingRow label="Loaded on issue" hint={longDate(card.issuedAt)}>
          <span className="text-[0.92rem] tabular-nums text-gm-soft">{pence(card.openingBalancePence)}</span>
        </SettingRow>
      </div>

      <Section title="Card activity">
        {data.entries.length === 0 ? (
          <div className="gm-card px-5 py-8 text-center text-sm text-gm-soft">No card activity yet.</div>
        ) : (
          <ul className="gm-card divide-y divide-gm-line overflow-hidden">
            {data.entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
