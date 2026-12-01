import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Notice, Spinner } from '../components/ui';
import { dayShort, pence } from '../format';
import { useModelData } from './Home';
import { Icon, ScreenTitle, Section } from './ModelLayout';
import { Amount, EntryRow } from './parts';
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
  if (!data) return <Spinner label="Loading" />;

  const { balances, bankAccount } = data;
  const effectiveMode = mode === 'withdraw' && !bankAccount ? 'bank' : mode;
  const close = () => {
    setMode('idle');
    if (params.get('withdraw')) setParams({});
  };

  if (done) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gm-ink text-white">{Icon.check}</span>
        <p className="gm-label mt-8">Sent</p>
        <Amount value={done.amountPence} className="mt-2 block text-[3.2rem] leading-none" />
        <p className="mt-4 max-w-[17rem] text-[0.95rem] leading-relaxed text-gm-soft">
          On its way to {done.account} by Faster Payments. It usually arrives in seconds.
        </p>
        <button type="button" className="gm-btn-dark mt-10 w-full" onClick={() => setDone(null)}>
          Done
        </button>
      </div>
    );
  }

  return (
    <>
      <ScreenTitle title="Wallet" />

      <section className="gm-card p-6">
        <p className="text-[0.8rem] text-gm-mute">Available to withdraw</p>
        <Amount value={balances.availablePence} className="mt-1 block text-[3.2rem] leading-none" />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-gm-line pt-4">
          <div>
            <p className="text-[0.75rem] text-gm-mute">Clearing</p>
            <p className="mt-0.5 text-[1.05rem] font-medium tabular-nums">{pence(balances.clearingPence)}</p>
            {balances.nextClearingAt ? (
              <p className="text-[0.75rem] text-gm-mute">Available {dayShort(balances.nextClearingAt)}</p>
            ) : null}
          </div>
          <div>
            <p className="text-[0.75rem] text-gm-mute">Earned this year</p>
            <p className="mt-0.5 text-[1.05rem] font-medium tabular-nums">{pence(balances.earnedThisYearPence)}</p>
          </div>
        </div>
        {effectiveMode === 'idle' ? (
          <button type="button" className="gm-btn-dark mt-6 w-full" onClick={() => setMode(bankAccount ? 'withdraw' : 'bank')}>
            Withdraw to bank
          </button>
        ) : null}
      </section>

      {effectiveMode === 'withdraw' && bankAccount ? (
        <WithdrawPanel
          available={balances.availablePence}
          bank={bankAccount}
          onCancel={close}
          onChangeBank={() => setMode('bank')}
          onDone={(amountPence) => {
            setDone({ amountPence, account: `${bankAccount.accountHolder}, account ending ${bankAccount.accountMasked.slice(-4)}` });
            close();
            void reload();
          }}
        />
      ) : null}

      {effectiveMode === 'bank' ? (
        <BankPanel
          onCancel={close}
          onSaved={() => {
            void reload();
            setMode('withdraw');
          }}
        />
      ) : null}

      <p className="mt-4 px-1 text-[0.8rem] leading-relaxed text-gm-mute">
        Fees from your jobs land here within {data.clearingHours} hours of sign-off. Withdraw instantly, any day, at no
        cost. Payments by {data.provider.name}.
      </p>

      <Section title="Bank account">
        {bankAccount ? (
          <div className="gm-card flex items-center gap-4 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gm-fill">{Icon.wallet}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.92rem] font-medium">{bankAccount.accountHolder}</p>
              <p className="text-[0.8rem] tabular-nums text-gm-mute">
                {bankAccount.bankName ? `${bankAccount.bankName}, ` : ''}account ending {bankAccount.accountMasked.slice(-4)}
              </p>
            </div>
            <button type="button" className="text-[0.85rem] font-medium text-gm-soft" onClick={() => setMode('bank')}>
              Change
            </button>
          </div>
        ) : (
          <button type="button" className="gm-card flex w-full items-center justify-between p-4 text-left" onClick={() => setMode('bank')}>
            <span className="text-[0.92rem]">Add your bank account</span>
            {Icon.chevronRight}
          </button>
        )}
      </Section>

      <Section title="Activity">
        {data.entries.length === 0 ? (
          <div className="gm-card px-5 py-8 text-center text-sm text-gm-soft">Job payments and withdrawals appear here.</div>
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
    <form onSubmit={submit} className="gm-card mt-4 p-6" noValidate>
      <div className="flex items-center justify-between">
        <p className="gm-serif text-[1.55rem] leading-none">Withdraw</p>
        <button type="button" className="text-[0.85rem] font-medium text-gm-mute" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {error ? (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}

      <label htmlFor="amount" className="sr-only">
        Amount
      </label>
      <div className="mt-6 flex items-baseline justify-center">
        <span className="gm-serif text-[3.2rem] leading-none text-gm-mute">£</span>
        <input
          id="amount"
          inputMode="decimal"
          style={{ width: `${Math.max(amount.length, 1) * 0.47 + 0.05}em` }}
          className="gm-serif max-w-[15rem] bg-transparent text-left text-[3.2rem] leading-none outline-none"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 text-[0.8rem] text-gm-mute">
        <span>{pence(available)} available</span>
        <button type="button" className="rounded-full bg-gm-fill px-3 py-1 font-medium text-gm-ink" onClick={() => setAmount((available / 100).toFixed(2))}>
          Max
        </button>
      </div>

      <button
        type="button"
        onClick={onChangeBank}
        className="mt-6 flex w-full items-center gap-3 rounded-xl border border-gm-line px-4 py-3 text-left"
      >
        <span className="text-gm-mute">{Icon.wallet}</span>
        <span className="flex-1 text-[0.88rem]">
          {bank.accountHolder} <span className="text-gm-mute">· ending {bank.accountMasked.slice(-4)}</span>
        </span>
        <span className="text-gm-mute">{Icon.chevronRight}</span>
      </button>

      <button type="submit" className="gm-btn-dark mt-4 w-full" disabled={busy || available <= 0}>
        {busy ? 'Sending' : 'Send now'}
      </button>
      <p className="mt-3 text-center text-[0.75rem] text-gm-mute">Instant by Faster Payments. No fee.</p>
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
      <label htmlFor={key} className="gm-field-label">
        {label}
      </label>
      <input id={key} className="gm-input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </div>
  );

  return (
    <form onSubmit={submit} className="gm-card mt-4 space-y-4 p-6" noValidate>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="gm-serif text-[1.55rem] leading-none">Your bank account</p>
          <p className="mt-2 text-[0.85rem] text-gm-soft">A UK account in your name. Genesis only keeps the last four digits.</p>
        </div>
        <button type="button" className="text-[0.85rem] font-medium text-gm-mute" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {field('accountHolder', 'Name on the account', { autoComplete: 'name' })}
      <div className="grid grid-cols-[1fr_1.35fr] gap-3">
        {field('sortCode', 'Sort code', { inputMode: 'numeric', placeholder: '00-00-00', maxLength: 8 })}
        {field('accountNumber', 'Account number', { inputMode: 'numeric', placeholder: '8 digits', maxLength: 8 })}
      </div>
      <button type="submit" className="gm-btn-dark w-full" disabled={busy}>
        {busy ? 'Saving' : 'Save account'}
      </button>
    </form>
  );
}
