import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Notice, Spinner } from '../components/ui';
import { pence, whenLabel } from '../format';
import { useModelData } from './Home';
import { ScreenTitle, Section } from './ModelLayout';
import { EntryRow } from './parts';
import type { BankAccount, Balances, Entry, Provider } from './types';

interface WalletData {
  balances: Balances;
  entries: Entry[];
  bankAccount: BankAccount | null;
  provider: Provider;
  clearingHours: number;
}

export function ModelWallet() {
  const { data, error, reload } = useModelData<WalletData>('/model/wallet');
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState<'idle' | 'withdraw' | 'bank'>(params.get('withdraw') ? 'withdraw' : 'idle');
  const [done, setDone] = useState<{ amountPence: number; account: string } | null>(null);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading wallet" />;

  const { balances, bankAccount } = data;
  const close = () => {
    setMode('idle');
    if (params.get('withdraw')) setParams({});
  };

  return (
    <>
      <ScreenTitle eyebrow="Earnings" title="Wallet" />

      {done ? (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900" role="status">
          <p className="font-display text-xl">{pence(done.amountPence)} is on its way</p>
          <p className="mt-1 text-sm">
            Sent by Faster Payments to {done.account}. It usually arrives within a few minutes.
          </p>
        </div>
      ) : null}

      <section className="rounded-2xl bg-ink p-5 text-bone">
        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-bone/60">Available to withdraw</p>
        <p className="mt-1 font-display text-[2.6rem] leading-none">{pence(balances.availablePence)}</p>
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-bone/15 pt-4 text-sm">
          <div>
            <p className="text-[0.58rem] uppercase tracking-[0.16em] text-bone/50">Clearing</p>
            <p className="mt-0.5 font-display text-lg">{pence(balances.clearingPence)}</p>
            {balances.nextClearingAt ? (
              <p className="text-xs text-bone/60">Available {whenLabel(balances.nextClearingAt)}</p>
            ) : null}
          </div>
          <div>
            <p className="text-[0.58rem] uppercase tracking-[0.16em] text-bone/50">Earned this year</p>
            <p className="mt-0.5 font-display text-lg">{pence(balances.earnedThisYearPence)}</p>
          </div>
        </div>
        {mode === 'idle' ? (
          <button
            type="button"
            className="btn mt-5 w-full bg-bone text-ink hover:bg-brass-soft"
            onClick={() => {
              setDone(null);
              setMode(bankAccount ? 'withdraw' : 'bank');
            }}
          >
            Withdraw to bank
          </button>
        ) : null}
      </section>

      {mode === 'withdraw' && bankAccount ? (
        <WithdrawPanel
          available={balances.availablePence}
          bank={bankAccount}
          onCancel={close}
          onChangeBank={() => setMode('bank')}
          onDone={(amountPence) => {
            setDone({ amountPence, account: `${bankAccount.accountHolder}, ${bankAccount.accountMasked}` });
            close();
            void reload();
          }}
        />
      ) : null}

      {mode === 'bank' ? (
        <BankPanel
          onCancel={close}
          onSaved={() => {
            void reload();
            setMode('withdraw');
          }}
        />
      ) : null}

      <p className="mt-4 text-xs leading-relaxed text-ink-faint">
        When a job is signed off, your fee after commission is credited to this balance and clears within{' '}
        {data.clearingHours} hours. Withdrawals are instant, any day of the week. Payments are handled by{' '}
        {data.provider.name}
        {data.provider.mode === 'test' ? ' (test mode, no real money moves)' : ''}.
      </p>

      <Section title="Bank account">
        {bankAccount ? (
          <div className="card flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-medium text-ink">{bankAccount.accountHolder}</p>
              <p className="mt-0.5 font-mono text-xs text-ink-soft">
                {bankAccount.sortCodeMasked} · {bankAccount.accountMasked}
              </p>
            </div>
            <button type="button" className="label-caps hover:text-ink" onClick={() => setMode('bank')}>
              Change
            </button>
          </div>
        ) : (
          <div className="card p-5 text-sm text-ink-soft">
            No bank account yet.{' '}
            <button type="button" className="text-brass underline" onClick={() => setMode('bank')}>
              Add one
            </button>{' '}
            to withdraw your earnings.
          </div>
        )}
      </Section>

      <Section title="Activity">
        {data.entries.length === 0 ? (
          <div className="card px-5 py-8 text-center text-sm text-ink-soft">Job payments and withdrawals appear here.</div>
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

function WithdrawPanel({
  available,
  bank,
  onCancel,
  onChangeBank,
  onDone,
}: {
  available: number;
  bank: BankAccount;
  onCancel: () => void;
  onChangeBank: () => void;
  onDone: (amountPence: number) => void;
}) {
  const [amount, setAmount] = useState(available > 0 ? (available / 100).toFixed(2) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const amountPence = Math.round(Number(amount.replace(/[£,\s]/g, '')) * 100);
    if (!Number.isFinite(amountPence) || amountPence <= 0) {
      setError('Enter an amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/model/withdrawals', { amountPence });
      onDone(amountPence);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The withdrawal did not go through. Your balance has not changed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card mt-4 space-y-4 p-5" noValidate>
      <p className="font-display text-xl text-ink">Withdraw</p>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div>
        <label htmlFor="amount" className="label-caps mb-1.5 block">
          Amount
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-xl text-ink-faint">£</span>
          <input
            id="amount"
            inputMode="decimal"
            className="field !py-3 pl-8 font-display !text-2xl"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-ink-faint">
          <span>{pence(available)} available</span>
          <button type="button" className="text-brass underline" onClick={() => setAmount((available / 100).toFixed(2))}>
            Withdraw all
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-sm border border-rule bg-bone px-3 py-2.5 text-sm">
        <span>
          To {bank.accountHolder} <span className="font-mono text-xs text-ink-soft">{bank.accountMasked}</span>
        </span>
        <button type="button" className="label-caps hover:text-ink" onClick={onChangeBank}>
          Change
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={busy || available <= 0}>
          {busy ? 'Sending' : 'Send now'}
        </button>
      </div>
      <p className="text-xs text-ink-faint">Instant by Faster Payments. No fee.</p>
    </form>
  );
}

function BankPanel({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ accountHolder: '', sortCode: '', accountNumber: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/model/bank-account', form);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not save those details.');
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={key} className="label-caps mb-1.5 block">
        {label}
      </label>
      <input
        id={key}
        className="field"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        {...props}
      />
    </div>
  );

  return (
    <form onSubmit={submit} className="card mt-4 space-y-4 p-5" noValidate>
      <div>
        <p className="font-display text-xl text-ink">Your bank account</p>
        <p className="mt-1 text-sm text-ink-soft">A UK account in your own name. Your details are held by our payment provider; Genesis only keeps the last four digits.</p>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {field('accountHolder', 'Name on the account', { autoComplete: 'name' })}
      <div className="grid grid-cols-[1fr_1.4fr] gap-3">
        {field('sortCode', 'Sort code', { inputMode: 'numeric', placeholder: '00-00-00', maxLength: 8 })}
        {field('accountNumber', 'Account number', { inputMode: 'numeric', placeholder: '8 digits', maxLength: 8 })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving' : 'Save'}
        </button>
      </div>
    </form>
  );
}
