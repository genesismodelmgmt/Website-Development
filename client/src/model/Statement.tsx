import { Link, useSearchParams } from 'react-router-dom';
import { Notice, Spinner } from '../components/ui';
import { pence } from '../format';
import { LiveMark, useModelData } from './Home';
import { Icon } from './ModelLayout';
import { Amount } from './parts';
import type { Statement } from './types';

interface StatementData {
  statement: Statement;
  issuer: string;
  holder: string;
}

const KIND_LABEL: Record<string, string> = {
  card_opening: 'Card loaded',
  card_topup: 'Weekly allowance',
  card_spend: 'Card payment',
};

function dayHeading(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function ModelStatement() {
  const [params, setParams] = useSearchParams();
  const month = params.get('month') ?? '';
  const { data, error } = useModelData<StatementData>(`/model/card/statement${month ? `?month=${month}` : ''}`);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <Spinner label="Loading" />;
  const { statement } = data;

  // Group lines by day, newest first.
  const days: Array<{ day: string; lines: Statement['lines'] }> = [];
  for (const line of statement.lines) {
    const day = line.at.slice(0, 10);
    const last = days[days.length - 1];
    if (last && last.day === day) last.lines.push(line);
    else days.push({ day, lines: [line] });
  }

  return (
    <>
      <div className="flex items-center justify-between pt-1 print:hidden">
        <Link to="/app/card" className="-ml-1.5 inline-flex items-center gap-0.5 text-[0.88rem] font-medium text-gm-soft">
          {Icon.chevronLeft} Expenses card
        </Link>
        <button type="button" onClick={() => window.print()} className="text-[0.85rem] font-medium text-gm-soft">
          Save as PDF
        </button>
      </div>

      <header className="mb-5 mt-4">
        <div className="flex items-center justify-between">
          <p className="gm-label">{data.issuer ? `${data.issuer} · ` : ''}Expenses card</p>
          <span className="print:hidden">
            <LiveMark tone="light" />
          </span>
        </div>
        <h1 className="gm-serif mt-2 text-[2.4rem] leading-[1.05]">Statement</h1>
        <p className="mt-1 text-[0.9rem] text-gm-soft">
          {data.holder} · {statement.label}
        </p>
      </header>

      <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1 print:hidden [scrollbar-width:none]">
        {statement.months.map((m) => (
          <button
            key={m.month}
            type="button"
            onClick={() => setParams({ month: m.month })}
            className={`h-9 shrink-0 rounded-full border px-4 text-[0.82rem] font-medium transition ${
              m.month === statement.month ? 'border-gm-ink bg-gm-ink text-white' : 'border-gm-line bg-gm-surface text-gm-soft'
            }`}
          >
            {m.label.replace(/ \d{4}$/, '')}
          </button>
        ))}
      </div>

      <section className="gm-card p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[0.78rem] text-gm-mute">Closing balance</p>
            <Amount value={statement.closingPence} className="block text-[2.4rem] leading-none" />
          </div>
          <p className="pb-1 text-right text-[0.78rem] text-gm-mute">
            Opening
            <br />
            <span className="text-[0.9rem] tabular-nums text-gm-soft">{pence(statement.openingPence)}</span>
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-gm-line pt-4">
          <div>
            <p className="text-[0.75rem] text-gm-mute">Money in</p>
            <p className="mt-0.5 text-[1rem] font-medium tabular-nums text-gm-pos">+{pence(statement.moneyInPence)}</p>
          </div>
          <div>
            <p className="text-[0.75rem] text-gm-mute">Money out</p>
            <p className="mt-0.5 text-[1rem] font-medium tabular-nums">−{pence(statement.moneyOutPence)}</p>
          </div>
        </div>
      </section>

      {days.length === 0 ? (
        <div className="gm-card mt-6 px-5 py-8 text-center text-sm text-gm-soft">No card activity this month.</div>
      ) : (
        days.map((group) => (
          <section key={group.day} className="mt-6">
            <p className="gm-label mb-2.5">{dayHeading(group.day)}</p>
            <ul className="gm-card divide-y divide-gm-line overflow-hidden">
              {group.lines.map((line) => (
                <li key={line.id} className="flex items-center gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.92rem] font-medium">{line.description}</p>
                    <p className="mt-0.5 text-[0.76rem] text-gm-mute">
                      {KIND_LABEL[line.kind] ?? 'Card'} ·{' '}
                      {new Date(line.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[0.95rem] font-medium tabular-nums ${line.amountPence > 0 ? 'text-gm-pos' : ''}`}>
                      {line.amountPence > 0 ? '+' : '−'}
                      {pence(Math.abs(line.amountPence))}
                    </p>
                    <p className="text-[0.74rem] tabular-nums text-gm-mute">{pence(line.balancePence)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <p className="mt-6 px-1 text-[0.75rem] leading-relaxed text-gm-mute">
        Genesis business expenses card{data.issuer ? ` issued by ${data.issuer}` : ''}. Balances and payments update as they happen.
      </p>
    </>
  );
}
