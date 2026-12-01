import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Notice, Spinner } from '../components/ui';
import { pence, spanLabel, titleCase, whenLabel } from '../format';
import { useModelData } from './Home';
import { Icon, ScreenTitle } from './ModelLayout';
import { Amount, JobRow, StatusDot, jobState } from './parts';
import type { Job } from './types';

function groupByMonth(jobs: Job[]) {
  const groups: Array<{ month: string; jobs: Job[] }> = [];
  for (const job of jobs) {
    const month = new Date(job.startDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.jobs.push(job);
    else groups.push({ month, jobs: [job] });
  }
  return groups;
}

export function ModelBookings() {
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') === 'past' ? 'past' : 'upcoming';
  const { data, error } = useModelData<{ jobs: Job[] }>(`/model/jobs?scope=${scope}`);

  return (
    <>
      <ScreenTitle title="Bookings" />

      <div className="mb-6 grid grid-cols-2 rounded-full bg-gm-fill p-1" role="tablist">
        {(['upcoming', 'past'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={scope === value}
            type="button"
            onClick={() => setParams(value === 'past' ? { scope: 'past' } : {})}
            className={`h-10 rounded-full text-[0.88rem] font-medium transition ${
              scope === value ? 'bg-white text-gm-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]' : 'text-gm-mute'
            }`}
          >
            {value === 'upcoming' ? 'Upcoming' : 'Past'}
          </button>
        ))}
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {!data && !error ? <Spinner label="Loading" /> : null}

      {data && data.jobs.length === 0 ? (
        <div className="gm-card px-6 py-12 text-center">
          <p className="gm-serif text-2xl">Nothing here yet</p>
          <p className="mt-2 text-sm text-gm-soft">
            {scope === 'upcoming'
              ? 'Options and confirmations appear the moment your agent adds them.'
              : 'Past jobs and their payments will collect here.'}
          </p>
        </div>
      ) : null}

      {data
        ? groupByMonth(data.jobs).map((group) => (
            <section key={group.month} className="mb-6">
              <p className="gm-label mb-3">{group.month}</p>
              <ul className="gm-card divide-y divide-gm-line overflow-hidden">
                {group.jobs.map((job) => (
                  <li key={job.id}>
                    <JobRow job={job} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        : null}
    </>
  );
}

function Detail({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-5 py-3.5 text-[0.92rem]">
      <span className="mt-0.5 text-gm-mute">{icon}</span>
      <span>{children}</span>
    </div>
  );
}

function FeeRow({ label, children, strong = false }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between px-5 ${strong ? 'py-4' : 'py-3'} text-[0.92rem]`}>
      <span className={strong ? 'font-medium' : 'text-gm-soft'}>{label}</span>
      {children}
    </div>
  );
}

export function ModelBookingDetail() {
  const { id } = useParams();
  const { data, error } = useModelData<{ job: Job }>(`/model/jobs/${id}`);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading" />;
  const { job } = data;

  const payment =
    job.status === 'cancelled'
      ? null
      : job.payment === 'paid'
        ? 'Paid into your balance'
        : job.payment === 'clearing' && job.availableAt
          ? `In your balance ${whenLabel(job.availableAt)}`
          : 'Paid into your balance within 24 hours of the job';

  return (
    <>
      <Link to="/app/bookings" className="-ml-1.5 inline-flex items-center gap-0.5 pt-1 text-[0.88rem] font-medium text-gm-soft">
        {Icon.chevronLeft} Bookings
      </Link>

      <header className="mb-6 mt-4">
        <div className="flex items-center justify-between">
          <p className="gm-label">{titleCase(job.jobType)}</p>
          <StatusDot status={jobState(job)} />
        </div>
        <h1 className="gm-serif mt-2 text-[2.6rem] leading-[1.02]">{job.clientName}</h1>
        <p className="mt-1 text-[1rem] text-gm-soft">{job.title}</p>
      </header>

      <div className="gm-card divide-y divide-gm-line">
        <Detail icon={Icon.calendar}>
          {spanLabel(job.startDate, job.endDate)}
        </Detail>
        {job.callTime ? <Detail icon={Icon.clock}>Call time {job.callTime}</Detail> : null}
        {job.location ? <Detail icon={Icon.pin}>{job.location}</Detail> : null}
      </div>

      {job.notes ? (
        <div className="mt-4 rounded-2xl bg-gm-fill px-5 py-4">
          <p className="text-[0.78rem] font-medium text-gm-mute">From your agent</p>
          <p className="mt-1 text-[0.92rem] leading-relaxed">{job.notes}</p>
        </div>
      ) : null}

      {job.status !== 'cancelled' && job.grossFeePence > 0 ? (
        <>
          <h2 className="gm-serif mb-3 mt-9 text-[1.55rem] leading-none">Your fee</h2>
          <div className="gm-card divide-y divide-gm-line">
            <FeeRow label="Fee">
              <span className="tabular-nums">{pence(job.grossFeePence)}</span>
            </FeeRow>
            <FeeRow label={`Agency commission, ${job.commissionPercent}%`}>
              <span className="tabular-nums text-gm-soft">−{pence(job.grossFeePence - job.netFeePence)}</span>
            </FeeRow>
            <FeeRow label="You receive" strong>
              <Amount value={job.netFeePence} className="text-[1.7rem] leading-none" />
            </FeeRow>
          </div>
          {payment ? <p className="mt-3 px-1 text-[0.82rem] text-gm-mute">{payment}.</p> : null}
        </>
      ) : null}
    </>
  );
}
