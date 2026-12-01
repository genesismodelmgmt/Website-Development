import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { closeLive } from './live';
import wordmark from '../assets/genesis-wordmark.png';

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** One line-icon set for the whole app. */
export const Icon = {
  home: (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...line}>
      <path d="M3.75 10.25 12 3.75l8.25 6.5v9a1 1 0 0 1-1 1h-4.5v-6.5h-5.5v6.5h-4.5a1 1 0 0 1-1-1z" />
    </svg>
  ),
  bookings: (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...line}>
      <rect x="3.75" y="5" width="16.5" height="15.25" rx="2.5" />
      <path d="M3.75 9.75h16.5M8.25 3v3.5M15.75 3v3.5" />
    </svg>
  ),
  wallet: (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...line}>
      <rect x="3.25" y="5.5" width="17.5" height="14" rx="2.5" />
      <path d="M3.25 9.5h17.5M15.5 14.5h2" />
    </svg>
  ),
  card: (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...line}>
      <rect x="2.75" y="5.75" width="18.5" height="12.5" rx="2.25" />
      <path d="M6.25 14.75h3.5" />
      <rect x="6.25" y="8.75" width="3" height="2.5" rx="0.6" />
    </svg>
  ),
  documents: (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...line}>
      <path d="M6.5 3.25h7.25l4.75 4.75v12.75H6.5z" />
      <path d="M13.75 3.25V8h4.75M9.5 12.75h5.5M9.5 16.25h5.5" />
    </svg>
  ),
  arrowOut: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M7 17 17 7M8.5 7H17v8.5" />
    </svg>
  ),
  arrowIn: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M17 7 7 17M15.5 17H7V8.5" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  bag: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M5.5 8h13l-1 12h-11z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </svg>
  ),
  upload: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M12 16V4.5M7 9.5l5-5 5 5M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" {...line}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  ),
  pin: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" {...line}>
      <path d="M12 20.5s-6.5-5.6-6.5-10.75a6.5 6.5 0 0 1 13 0C18.5 14.9 12 20.5 12 20.5z" />
      <circle cx="12" cy="9.75" r="2.25" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" {...line}>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5" />
    </svg>
  ),
  chevronLeft: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </svg>
  ),
  chevronRight: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" {...line}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" {...line} strokeWidth={1.8}>
      <path d="m5.5 12.5 4.25 4.25L18.5 8" />
    </svg>
  ),
  file: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M7 3.25h7l4 4V20.75H7z" />
      <path d="M14 3.25v4h4" />
    </svg>
  ),
  contactless: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" {...line} strokeWidth={1.4}>
      <path d="M8 8.5a5 5 0 0 1 0 7M11.25 6.25a8.25 8.25 0 0 1 0 11.5M14.5 4a11.5 11.5 0 0 1 0 16" />
    </svg>
  ),
  snow: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" {...line}>
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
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
  const [menuOpen, setMenuOpen] = useState(false);

  const initials = (user?.fullName ?? '')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('');

  const handleSignOut = async () => {
    closeLive();
    await signOut();
    navigate('/app/sign-in');
  };

  return (
    <div className="gm min-h-full">
      <div className="mx-auto flex min-h-full max-w-md flex-col">
        <header className="gm-safe-top print:hidden sticky top-0 z-30 bg-gm-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="relative flex h-14 items-center justify-center px-5">
            <img src={wordmark} alt="Genesis" className="h-[17px] w-auto select-none" draggable={false} />
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="absolute right-5 flex h-9 w-9 items-center justify-center rounded-full bg-gm-ink text-[0.72rem] font-semibold tracking-wide text-white"
              aria-label="Your account"
              aria-expanded={menuOpen}
            >
              {initials}
            </button>
            {menuOpen ? (
              <div className="gm-card absolute right-5 top-12 w-56 p-2 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.35)]">
                <p className="px-3 pt-2 text-sm font-medium">{user?.fullName}</p>
                <p className="truncate px-3 pb-2 text-xs text-gm-mute">{user?.email}</p>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-gm-ink hover:bg-gm-fill"
                >
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main className="flex-1 px-5 pb-32 pt-3" onClick={() => menuOpen && setMenuOpen(false)}>
          <Outlet />
        </main>

        <nav
          aria-label="App sections"
          className="gm-safe-bottom print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-gm-line bg-white pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5 px-2">
            {TABS.map((tab) => (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center gap-1 pb-1.5 pt-2.5 text-[0.66rem] font-medium transition ${
                      isActive ? 'text-gm-ink' : 'text-gm-mute hover:text-gm-soft'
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
    <section className="mt-9">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="gm-serif text-[1.55rem] leading-none">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ScreenTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-6 pt-2">
      {eyebrow ? <p className="gm-label mb-2">{eyebrow}</p> : null}
      <h1 className="gm-serif text-[2.4rem] leading-[1.05]">{title}</h1>
      {children ? <div className="mt-2 text-[0.92rem] leading-relaxed text-gm-soft">{children}</div> : null}
    </header>
  );
}

export function SeeAll({ to, label = 'See all' }: { to: string; label?: string }) {
  return (
    <NavLink to={to} className="inline-flex items-center gap-0.5 text-[0.82rem] font-medium text-gm-soft hover:text-gm-ink">
      {label}
      {Icon.chevronRight}
    </NavLink>
  );
}
