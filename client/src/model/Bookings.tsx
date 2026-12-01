import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Notice, Spinner } from '../components/ui';
import { longDate, pence, titleCase, whenLabel } from '../format';
import { useModelData } from './Home';
import { ScreenTitle } from './ModelLayout';
import { JobRow, Pill } from './parts';
import type { Job } from './types';

export function ModelBookings() {
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') === 'past' ? 'past' : 'upcoming';
  const { data, error } = useModelData<{ jobs: Job[] }>(`/model/jobs?scope=${scope}`);

  return (
    <>
      <ScreenTitle eyebrow="Your diary" title="Bookings" />

      <div className="mb-5 grid grid-cols-2 rounded-full border border-rule bg-paper p-1" role="tablist">
        {(['upcoming', 'past'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={scope === value}
            type="button"
            onClick={() => setParams(value === 'past' ? { scope: 'past' } : {})}
            className={`rounded-full py-2 text-[0.7rem] font-semibold uppercase tracking-[0.12em] transition ${
              scope === value ? 'bg-ink text-bone' : 'text-ink-faint hover:text-ink'
            }`}
          >
            {value === 'upcoming' ? 'Upcoming' : 'Past'}
          </button>
        ))}
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {!data && !error ? <Spinner label="Loading bookings" /> : null}

      {data && data.jobs.length === 0 ? (
        <div className="card px-5 py-10 text-center text-sm text-ink-soft">
          {scope === 'upcoming'
            ? 'Nothing in the diary yet. Your agent adds options and confirmations here as they happen.'
            : 'Past jobs and their payments will collect here.'}
        </div>
      ) : null}

      {data && data.jobs.length > 0 ? (
        <ul className="space-y-3">
          {data.jobs.map((job) => (
            <li key={job.id}>
              <JobRow job={job} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3 text-sm">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}

export function ModelBookingDetail() {
  const { id } = useParams();
  const { data, error } = useModelData<{ job: Job }>(`/model/jobs/${id}`);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading booking" />;
  const { job } = data;

  const payment =
    job.status === 'cancelled'
      ? null
      : job.payment === 'paid'
        ? 'In your balance'
        : job.payment === 'clearing' && job.availableAt
          ? `Clearing, available ${whenLabel(job.availableAt)}`
          : 'Paid into your balance within 24 hours of the job';

  return (
    <>
      <Link to="/app/bookings" className="label-caps hover:text-ink">
        Back to bookings
      </Link>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div>
          <p className="label-caps">{job.reference}</p>
          <h1 className="mt-1 font-display text-[1.9rem] leading-tight text-ink">{job.clientName}</h1>
          <p className="mt-1 text-sm text-ink-soft">{job.title}</p>
        </div>
        <Pill status={job.status} />
      </div>

      <dl className="card mt-6 divide-y divide-rule">
        <Row label="Date">
          {longDate(job.startDate)}
          {job.endDate && job.endDate !== job.startDate ? ` to ${longDate(job.endDate)}` : ''}
        </Row>
        {job.callTime ? <Row label="Call time">{job.callTime}</Row> : null}
        {job.location ? <Row label="Location">{job.location}</Row> : null}
        <Row label="Type">{titleCase(job.jobType)}</Row>
      </dl>

      {job.notes ? (
        <div className="mt-4 rounded-sm border border-brass/30 bg-brass-soft px-4 py-3 text-sm text-ink">
          <p className="label-caps mb-1 !text-brass">From your agent</p>
          {job.notes}
        </div>
      ) : null}

      {job.status !== 'cancelled' && job.grossFeePence > 0 ? (
        <>
          <h2 className="mt-8 mb-3 font-display text-xl text-ink">Your fee</h2>
          <dl className="card divide-y divide-rule">
            <Row label="Fee">{pence(job.grossFeePence)}</Row>
            <Row label={`Agency commission (${job.commissionPercent}%)`}>
              {pence(job.grossFeePence - job.netFeePence)}
            </Row>
            <Row label="You receive">
              <span className="font-display text-lg">{pence(job.netFeePence)}</span>
            </Row>
          </dl>
          {payment ? <p className="mt-3 text-sm text-ink-soft">{payment}.</p> : null}
        </>
      ) : null}
    </>
  );
}
