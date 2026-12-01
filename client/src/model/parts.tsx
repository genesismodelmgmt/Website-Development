import { Link } from 'react-router-dom';
import { dayLabel, pence, shortDate, titleCase } from '../format';
import type { Card, Entry, Job } from './types';

/** The Genesis card, drawn. Ink with a brass edge, the way the physical card is specified. */
export function GenesisCardFace({ card, name, balancePence }: { card: Card; name: string; balancePence?: number }) {
  const frozen = card.status === 'frozen';
  return (
    <div
      className={`relative aspect-[1.586] w-full overflow-hidden rounded-2xl bg-ink p-5 text-bone shadow-[0_18px_40px_-18px_rgba(22,21,15,0.6)] ${
        frozen ? 'opacity-60 grayscale' : ''
      }`}
      aria-label={`Genesis card ending ${card.last4}${frozen ? ', frozen' : ''}`}
    >
      <div
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border border-brass/40"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-6 -top-14 h-44 w-44 rounded-full border border-brass/25"
        aria-hidden
      />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-display text-xl tracking-[0.14em]">GENESIS</p>
            <p className="mt-0.5 text-[0.55rem] uppercase tracking-[0.2em] text-bone/50">Model Management</p>
          </div>
          {balancePence !== undefined ? (
            <div className="text-right">
              <p className="text-[0.55rem] uppercase tracking-[0.18em] text-bone/50">Balance</p>
              <p className="font-display text-lg">{pence(balancePence)}</p>
            </div>
          ) : null}
        </div>

        <div className="h-7 w-10 rounded-md bg-gradient-to-br from-[#d8c49a] to-brass" aria-hidden />

        <div className="flex items-end justify-between">
          <div>
            <p className="font-mono text-[0.95rem] tracking-[0.18em]">•••• •••• •••• {card.last4}</p>
            <p className="mt-1.5 text-[0.62rem] uppercase tracking-[0.18em] text-bone/70">{name}</p>
          </div>
          <div className="text-right">
            <p className="text-[0.5rem] uppercase tracking-[0.18em] text-bone/50">Expires</p>
            <p className="font-mono text-xs">
              {String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}
            </p>
            <p className="mt-1 text-[0.7rem] font-semibold italic tracking-wide text-bone/80">VISA</p>
          </div>
        </div>
      </div>
      {frozen ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-paper px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-ink">
            Frozen
          </span>
        </div>
      ) : null}
    </div>
  );
}

const ENTRY_LABEL: Record<Entry['kind'], string> = {
  job_credit: 'Job paid',
  withdrawal: 'Withdrawal',
  card_opening: 'Card loaded',
  card_topup: 'Weekly top-up',
  card_spend: 'Card payment',
};

export function EntryRow({ entry }: { entry: Entry }) {
  const credit = entry.amountPence > 0;
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3.5">
      <div className="min-w-0">
        <p className="truncate text-sm text-ink">{entry.description}</p>
        <p className="mt-0.5 text-[0.68rem] uppercase tracking-[0.1em] text-ink-faint">
          {ENTRY_LABEL[entry.kind]} · {shortDate(entry.createdAt)}
          {entry.status === 'clearing' && credit ? ' · Clearing' : ''}
          {entry.status === 'failed' ? ' · Failed' : ''}
        </p>
      </div>
      <p
        className={`shrink-0 font-display text-base ${
          entry.status === 'failed' ? 'text-ink-faint line-through' : credit ? 'text-emerald-800' : 'text-ink'
        }`}
      >
        {credit ? '+' : '−'}
        {pence(Math.abs(entry.amountPence))}
      </p>
    </li>
  );
}

const STATUS_TONE: Record<string, string> = {
  confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  option: 'bg-amber-50 text-amber-800 border-amber-200',
  completed: 'bg-brass-soft text-brass border-brass/30',
  cancelled: 'bg-bone text-ink-faint border-rule',
  clearing: 'bg-sky-50 text-sky-800 border-sky-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  received: 'bg-sky-50 text-sky-800 border-sky-200',
  reviewed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  needs_attention: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function Pill({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${
        STATUS_TONE[status] ?? 'bg-bone text-ink-soft border-rule'
      }`}
    >
      {label ?? titleCase(status)}
    </span>
  );
}

export function JobRow({ job }: { job: Job }) {
  const date = new Date(job.startDate);
  return (
    <Link to={`/app/bookings/${job.id}`} className="card flex items-stretch gap-4 p-4 transition hover:border-brass">
      <div className="flex w-12 shrink-0 flex-col items-center justify-center border-r border-rule pr-4 text-center">
        <p className="text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">
          {date.toLocaleDateString('en-GB', { month: 'short' })}
        </p>
        <p className="font-display text-2xl leading-none text-ink">{date.getDate()}</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-[0.95rem] font-medium text-ink">{job.clientName}</p>
          <Pill status={job.status === 'completed' ? job.payment : job.status} label={job.status === 'completed' && job.payment === 'paid' ? 'Paid' : undefined} />
        </div>
        <p className="truncate text-sm text-ink-soft">{job.title}</p>
        <p className="mt-1 truncate text-[0.7rem] uppercase tracking-[0.08em] text-ink-faint">
          {dayLabel(job.startDate)}
          {job.callTime ? ` · Call ${job.callTime}` : ''}
          {job.location ? ` · ${job.location}` : ''}
        </p>
      </div>
    </Link>
  );
}
