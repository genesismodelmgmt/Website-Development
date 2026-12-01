import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import type { Provider } from './types';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Icon = {
  home: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
    </svg>
  ),
  bookings: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </svg>
  ),
  wallet: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}>
      <path d="M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 18.5z" />
      <path d="M4 7.5 15.5 4v3.5M16 13.75h1.5" />
    </svg>
  ),
  card: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 10h18M6.5 15h4" />
    </svg>
  ),
  documents: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}>
      <path d="M6 3.5h8l4 4v13H6z" />
      <path d="M14 3.5v4h4M9 12.5h6M9 16h6" />
    </svg>
  ),
};

const TABS = [
  { to: '/app', label: 'Home', icon: Icon.home, end: true },
  { to: '/app/bookings', label: 'Bookings', icon: Icon.bookings },
  { to: '/app/wallet', label: 'Wallet', icon: Icon.wallet },
  { to: '/app/card', label: 'Card', icon: Icon.card },
  { to: '/app/documents', label: 'Documents', icon: Icon.documents },
];

export function ModelLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [provider, setProvider] = useState<Provider | null>(null);

  useEffect(() => {
    api
      .get<{ provider: Provider }>('/model/card')
      .then((d) => setProvider(d.provider))
      .catch(() => undefined);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate('/app/sign-in');
  };

  return (
    <div className="min-h-full bg-bone">
      <div className="mx-auto flex min-h-full max-w-md flex-col bg-bone sm:border-x sm:border-rule">
        <header className="sticky top-0 z-20 border-b border-rule bg-paper/95 px-5 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))] backdrop-blur">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-display text-[1.05rem] leading-none tracking-[0.08em] text-ink">GENESIS</p>
              <p className="label-caps mt-1 !text-[0.6rem]">Model app</p>
            </div>
            <div className="flex items-center gap-3">
              {provider?.mode === 'test' ? (
                <span
                  className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-amber-800"
                  title="Payments run in the Stripe sandbox. No real money moves."
                >
                  Test mode
                </span>
              ) : null}
              <button
                type="button"
                onClick={handleSignOut}
                className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-ink-faint hover:text-ink"
                aria-label={`Sign out ${user?.fullName ?? ''}`}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-5 pb-28 pt-6">
          <Outlet />
        </main>

        <nav
          aria-label="App sections"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {TABS.map((tab) => (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center gap-1 py-2.5 text-[0.6rem] font-semibold uppercase tracking-[0.1em] transition ${
                      isActive ? 'text-brass' : 'text-ink-faint hover:text-ink'
                    }`
                  }
                >
                  {tab.icon}
                  {tab.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-xl text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ScreenTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      {eyebrow ? <p className="label-caps mb-1.5">{eyebrow}</p> : null}
      <h1 className="font-display text-[2rem] leading-tight text-ink">{title}</h1>
      {children ? <div className="mt-2 text-sm leading-relaxed text-ink-soft">{children}</div> : null}
    </header>
  );
}
