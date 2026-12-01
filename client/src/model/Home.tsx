import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Notice, Spinner } from '../components/ui';
import { dayLabel, dayShort, pence } from '../format';
import { Icon, SeeAll, Section } from './ModelLayout';
import { Amount, EntryRow, StatusDot, jobState } from './parts';
import { useLiveStatus, useLiveUpdates } from './live';
import type { ModelOverview } from './types';
import foDark from '../assets/firstoption-wordmark.png';
import { PoweredBy } from './ModelSignIn';

export function useModelData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api
        .get<T>(path)
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this screen.')),
    [path],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Reload the moment the server says something changed.
  useLiveUpdates(useCallback(() => void load(), [load]));

  return { data, error, reload: load, setData };
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function QuickAction({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <Link to={to} className="flex flex-col items-center gap-2">
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gm-line bg-gm-surface text-gm-ink transition hover:border-gm-ink">
        {icon}
      </span>
      <span className="text-[0.78rem] font-medium text-gm-soft">{label}</span>
    </Link>
  );
}

export function ModelHome() {
  const { data, error } = useModelData<ModelOverview>('/model/overview');

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading" />;

  const { model, balances, upcomingJobs, recentActivity, card } = data;
  const firstName = model.displayName.split(' ')[0];
  const next = upcomingJobs[0];
  const waitingDocs = data.documents.needs_attention ?? 0;
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <p className="gm-label pt-2">{today}</p>
      <h1 className="gm-serif mt-2 text-[2.4rem] leading-[1.05]">
        {greeting()}, {firstName}
      </h1>

      {/* Balance */}
      <section className="mt-6 rounded-[26px] bg-gm-ink px-6 pb-6 pt-6 text-white">
        <div className="flex items-center justify-between">
          <p className="text-[0.8rem] text-white/55">Available balance</p>
          <LiveMark />
        </div>
        <Amount value={balances.availablePence} className="mt-1 block text-[3.4rem] leading-none" />

        {balances.clearingPence > 0 && balances.nextClearingAt ? (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[0.8rem] text-white/85">
            {Icon.clock}
            {pence(balances.clearingPence)} arriving {dayShort(balances.nextClearingAt)}
          </p>
        ) : (
          <p className="mt-4 text-[0.8rem] text-white/55">Job fees land within {data.clearingHours} hours.</p>
        )}

        <Link to="/app/wallet?withdraw=1" className="gm-btn-light mt-6 w-full">
          Withdraw to bank
        </Link>
      </section>

      <div className="mt-6 grid grid-cols-4 gap-2">
        <QuickAction to="/app/wallet?withdraw=1" icon={Icon.arrowOut} label="Withdraw" />
        <QuickAction to="/app/card" icon={Icon.card} label="Card" />
        <QuickAction to="/app/bookings" icon={Icon.bookings} label="Diary" />
        <QuickAction to="/app/documents" icon={Icon.upload} label="Upload" />
      </div>

      {waitingDocs > 0 ? (
        <Link to="/app/documents" className="gm-card mt-6 flex items-center justify-between px-4 py-3.5 text-sm">
          <span>
            {model.agentName} needs {waitingDocs === 1 ? 'a document' : `${waitingDocs} documents`} from you
          </span>
          {Icon.chevronRight}
        </Link>
      ) : null}

      {next ? (
        <Section title="Next booking" action={<SeeAll to="/app/bookings" label="Diary" />}>
          <Link to={`/app/bookings/${next.id}`} className="gm-card block p-5 transition hover:border-gm-ink">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="gm-serif text-[1.7rem] leading-tight">{next.clientName}</p>
                <p className="text-[0.9rem] text-gm-soft">{next.title}</p>
              </div>
              <StatusDot status={jobState(next)} />
            </div>
            <div className="mt-4 space-y-2 border-t border-gm-line pt-4 text-[0.85rem] text-gm-soft">
              <p className="flex items-center gap-2.5">
                {Icon.calendar}
                {new Date(next.startDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
                {next.callTime ? `, call ${next.callTime}` : ''}
              </p>
              {next.location ? (
                <p className="flex items-center gap-2.5">
                  {Icon.pin}
                  {next.location}
                </p>
              ) : null}
            </div>
          </Link>
        </Section>
      ) : null}

      {card ? (
        <Section title="Expenses card" action={<SeeAll to="/app/card" label="Manage" />}>
          <Link to="/app/card" className="gm-card flex items-center gap-4 p-4 transition hover:border-gm-ink">
            <div
              className="flex h-12 w-[76px] shrink-0 items-center justify-center rounded-lg"
              style={{ background: 'linear-gradient(145deg, #262626, #000)' }}
              aria-hidden
            >
              <span className="gm-serif text-lg text-white">G</span>
            </div>
            <div className="min-w-0 flex-1">
              <Amount value={balances.cardPence} className="block text-[1.6rem] leading-none" />
              <p className="mt-1 text-[0.8rem] text-gm-mute">
                +{pence(card.weeklyTopupPence)} allowance on {dayLabel(card.nextTopupAt)}
              </p>
            </div>
            <span className="text-gm-mute">{Icon.chevronRight}</span>
          </Link>
        </Section>
      ) : null}

      <Section title="Activity" action={<SeeAll to="/app/wallet" />}>
        {recentActivity.length === 0 ? (
          <div className="gm-card px-5 py-8 text-center text-sm text-gm-soft">Your payments will appear here.</div>
        ) : (
          <ul className="gm-card divide-y divide-gm-line overflow-hidden">
            {recentActivity.slice(0, 4).map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </Section>

      <div className="mt-10">
        <PoweredBy src={foDark} />
      </div>
    </>
  );
}

/** A quiet "Live" mark: green when the update stream is connected. */
export function LiveMark({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const live = useLiveStatus();
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.72rem] font-medium ${tone === 'dark' ? 'text-white/60' : 'text-gm-mute'}`}>
      <span className="relative flex h-2 w-2">
        {live ? <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /> : null}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? 'bg-emerald-400' : 'bg-gm-mute'}`} />
      </span>
      {live ? 'Live' : 'Connecting'}
    </span>
  );
}
