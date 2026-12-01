import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import logoWhite from '../assets/genesis-logo-white.png';
import { pence, shortDate } from '../format';
import { Icon } from './ModelLayout';
import type { Card, Entry, Job } from './types';

/** £1,980 with a quieter .00, the way banking apps set a headline figure. */
export function Amount({ value, className = '' }: { value: number; className?: string }) {
  const formatted = pence(value);
  const dot = formatted.lastIndexOf('.');
  return (
    <span className={`gm-serif ${className}`}>
      {formatted.slice(0, dot)}
      <span className="opacity-45">{formatted.slice(dot)}</span>
    </span>
  );
}

/** The Genesis card, drawn with the house logo. */
export function GenesisCardFace({ card, name, compact = false }: { card: Card; name: string; compact?: boolean }) {
  const frozen = card.status === 'frozen';
  return (
    <div
      className={`relative aspect-[1.586] w-full overflow-hidden rounded-[20px] text-white shadow-[0_22px_38px_-22px_rgba(0,0,0,0.55)] ${
        frozen ? 'saturate-0' : ''
      }`}
      style={{ background: 'linear-gradient(145deg, #262626 0%, #0b0b0b 55%, #000 100%)' }}
      aria-label={`Genesis expenses card${card.issuer ? ` from ${card.issuer}` : ''}, ending ${card.last4}${frozen ? ', frozen' : ''}`}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.07) 45%, transparent 60%)' }}
        aria-hidden
      />
      <div className={`relative flex h-full flex-col justify-between ${compact ? 'p-4' : 'p-6'}`}>
        <div className="flex items-start justify-between">
          <img src={logoWhite} alt="Genesis Model Management" className={compact ? 'h-7' : 'h-10'} draggable={false} />
          <div className="text-right">
            {card.issuer ? (
              <p className={`font-semibold tracking-[0.01em] text-white ${compact ? 'text-[0.62rem]' : 'text-[0.82rem]'}`}>
                {card.issuer}
              </p>
            ) : null}
            <p className={`mt-0.5 uppercase tracking-[0.22em] text-white/50 ${compact ? 'text-[0.4rem]' : 'text-[0.5rem]'}`}>
              Expenses
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`${compact ? 'h-6 w-8' : 'h-8 w-11'} rounded-md`}
            style={{ background: 'linear-gradient(135deg, #e9e9e9 0%, #a9a9a9 45%, #d6d6d6 100%)' }}
            aria-hidden
          />
          <span className="text-white/60">{Icon.contactless}</span>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <p className={`font-mono tracking-[0.16em] text-white/90 ${compact ? 'text-[0.7rem]' : 'text-[0.95rem]'}`}>
              •••• {card.last4}
            </p>
            <p className="mt-1 text-[0.62rem] font-medium uppercase tracking-[0.2em] text-white/60">{name}</p>
          </div>
          <p className={`font-semibold italic tracking-tight text-white ${compact ? 'text-base' : 'text-[1.4rem]'}`}>VISA</p>
        </div>
      </div>
      {frozen ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/35">
          <span className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-[0.8rem] font-medium text-gm-ink">
            {Icon.snow} Frozen
          </span>
        </div>
      ) : null}
    </div>
  );
}

const ENTRY_ICON: Record<Entry['kind'], ReactNode> = {
  job_credit: Icon.arrowIn,
  withdrawal: Icon.arrowOut,
  card_opening: Icon.plus,
  card_topup: Icon.plus,
  card_spend: Icon.bag,
};

const ENTRY_LABEL: Record<Entry['kind'], string> = {
  job_credit: 'Job fee',
  withdrawal: 'To your bank',
  card_opening: 'Card loaded',
  card_topup: 'Weekly allowance',
  card_spend: 'Card payment',
};

export function EntryRow({ entry }: { entry: Entry }) {
  const credit = entry.amountPence > 0;
  const clearing = entry.status === 'clearing' && credit;
  return (
    <li className="flex items-center gap-3.5 px-4 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gm-fill text-gm-ink">
        {ENTRY_ICON[entry.kind]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.92rem] font-medium">{entry.description}</p>
        <p className="mt-0.5 text-[0.78rem] text-gm-mute">
          {ENTRY_LABEL[entry.kind]} · {shortDate(entry.createdAt)}
          {clearing ? ' · Clearing' : ''}
          {entry.status === 'failed' ? ' · Failed' : ''}
        </p>
      </div>
      <p
        className={`shrink-0 text-[0.95rem] font-medium tabular-nums ${
          entry.status === 'failed' ? 'text-gm-mute line-through' : credit ? 'text-gm-pos' : 'text-gm-ink'
        } ${clearing ? 'opacity-60' : ''}`}
      >
        {credit ? '+' : '−'}
        {pence(Math.abs(entry.amountPence))}
      </p>
    </li>
  );
}

const DOT: Record<string, { colour: string; label: string }> = {
  confirmed: { colour: 'bg-gm-pos', label: 'Confirmed' },
  option: { colour: 'bg-gm-warn', label: 'Option' },
  completed: { colour: 'bg-gm-mute', label: 'Completed' },
  cancelled: { colour: 'bg-gm-line', label: 'Cancelled' },
  clearing: { colour: 'bg-gm-warn', label: 'Clearing' },
  paid: { colour: 'bg-gm-pos', label: 'Paid' },
  unpaid: { colour: 'bg-gm-mute', label: 'Unpaid' },
  received: { colour: 'bg-gm-warn', label: 'With your agent' },
  reviewed: { colour: 'bg-gm-pos', label: 'Checked' },
  needs_attention: { colour: 'bg-red-600', label: 'Action needed' },
};

export function StatusDot({ status, label }: { status: string; label?: string }) {
  const tone = DOT[status] ?? { colour: 'bg-gm-mute', label: status };
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.75rem] font-medium text-gm-soft">
      <span className={`h-1.5 w-1.5 rounded-full ${tone.colour}`} aria-hidden />
      {label ?? tone.label}
    </span>
  );
}

/** Kept for the agency desk, which shares the vocabulary. */
export const Pill = StatusDot;

export function jobState(job: Job): string {
  return job.status === 'completed' ? job.payment : job.status;
}

export function JobRow({ job }: { job: Job }) {
  const date = new Date(job.startDate);
  return (
    <Link to={`/app/bookings/${job.id}`} className="flex items-center gap-4 px-4 py-4 transition hover:bg-gm-fill/60">
      <div className="flex w-11 shrink-0 flex-col items-center">
        <p className="text-[0.66rem] font-medium uppercase tracking-[0.14em] text-gm-mute">
          {date.toLocaleDateString('en-GB', { weekday: 'short' })}
        </p>
        <p className="gm-serif text-[1.9rem] leading-none">{date.getDate()}</p>
      </div>
      <div className="min-w-0 flex-1 border-l border-gm-line pl-4">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[0.95rem] font-semibold">{job.clientName}</p>
          <StatusDot status={jobState(job)} />
        </div>
        <p className="truncate text-[0.85rem] text-gm-soft">{job.title}</p>
        <p className="mt-1 truncate text-[0.78rem] text-gm-mute">
          {job.callTime ? `Call ${job.callTime}` : 'Time to follow'}
          {job.location ? ` · ${job.location}` : ''}
        </p>
      </div>
    </Link>
  );
}
