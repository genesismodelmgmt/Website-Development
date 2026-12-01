import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Notice, Spinner } from '../components/ui';
import { pence, whenLabel } from '../format';
import { Section } from './ModelLayout';
import { EntryRow, GenesisCardFace, JobRow } from './parts';
import type { ModelOverview } from './types';

export function useModelData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    api
      .get<T>(path)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this screen.'));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  return { data, error, reload: load, setData };
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function ModelHome() {
  const { data, error } = useModelData<ModelOverview>('/model/overview');

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading" />;

  const { model, balances, upcomingJobs, recentActivity, card } = data;
  const firstName = model.displayName.split(' ')[0];
  const waitingDocs = data.documents.needs_attention ?? 0;

  return (
    <>
      <p className="label-caps">{greeting()}</p>
      <h1 className="mt-1 font-display text-[2rem] leading-tight text-ink">{firstName}</h1>

      {/* Balance */}
      <section className="mt-6 rounded-2xl bg-ink p-5 text-bone">
        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-bone/60">Available to withdraw</p>
        <p className="mt-1 font-display text-[2.6rem] leading-none">{pence(balances.availablePence)}</p>

        {balances.clearingPence > 0 && balances.nextClearingAt ? (
          <p className="mt-3 text-sm text-bone/75">
            <span className="text-bone">{pence(balances.clearingPence)}</span> clearing, available{' '}
            {whenLabel(balances.nextClearingAt)}
          </p>
        ) : (
          <p className="mt-3 text-sm text-bone/60">Job fees land here within {data.clearingHours} hours of the job.</p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link to="/app/wallet?withdraw=1" className="btn bg-bone text-ink hover:bg-brass-soft">
            Withdraw
          </Link>
          <Link to="/app/wallet" className="btn border border-bone/25 text-bone hover:border-bone">
            Activity
          </Link>
        </div>
      </section>

      {waitingDocs > 0 ? (
        <div className="mt-4">
          <Notice tone="warn">
            Your agent has asked about {waitingDocs === 1 ? 'a document' : `${waitingDocs} documents`}.{' '}
            <Link to="/app/documents" className="underline">
              Take a look
            </Link>
          </Notice>
        </div>
      ) : null}

      {/* Card */}
      {card ? (
        <Section
          title="Genesis card"
          action={
            <Link to="/app/card" className="label-caps hover:text-ink">
              Manage
            </Link>
          }
        >
          <Link to="/app/card" className="block">
            <GenesisCardFace card={card} name={model.displayName} balancePence={balances.cardPence} />
          </Link>
          <p className="mt-3 text-sm text-ink-soft">
            Next top-up of {pence(card.weeklyTopupPence)} {whenLabel(card.nextTopupAt)}.
          </p>
        </Section>
      ) : null}

      {/* Diary */}
      <Section
        title="Coming up"
        action={
          <Link to="/app/bookings" className="label-caps hover:text-ink">
            All bookings
          </Link>
        }
      >
        {upcomingJobs.length === 0 ? (
          <div className="card px-5 py-8 text-center text-sm text-ink-soft">
            Nothing in the diary yet. Options and confirmed jobs appear here the moment your agent adds them.
          </div>
        ) : (
          <ul className="space-y-3">
            {upcomingJobs.map((job) => (
              <li key={job.id}>
                <JobRow job={job} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Recent activity"
        action={
          <Link to="/app/wallet" className="label-caps hover:text-ink">
            Wallet
          </Link>
        }
      >
        {recentActivity.length === 0 ? (
          <div className="card px-5 py-8 text-center text-sm text-ink-soft">No payments yet.</div>
        ) : (
          <ul className="card divide-y divide-rule">
            {recentActivity.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </Section>

      <p className="mt-10 text-center text-xs text-ink-faint">
        Your agent is {model.agentName} ·{' '}
        <a className="underline" href={`mailto:${model.agentEmail}`}>
          {model.agentEmail}
        </a>
      </p>
    </>
  );
}
