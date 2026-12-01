import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import foWhite from '../assets/firstoption-wordmark-white.png';
import logoWhite from '../assets/genesis-logo-white.png';
import { useAuth } from '../auth';

export function ModelSignIn() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      navigate('/app');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not sign you in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const input =
    'h-[52px] w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 text-[0.95rem] text-white outline-none transition placeholder:text-white/35 focus:border-white/60';

  return (
    <div className="gm min-h-[100dvh] !bg-black !text-white">
      <div className="gm-safe-top gm-safe-bottom mx-auto flex min-h-[100dvh] max-w-md flex-col px-7 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
        <div className="flex flex-1 flex-col items-center justify-center pb-10 pt-10 text-center">
          <img src={logoWhite} alt="Genesis Model Management" className="w-[220px]" draggable={false} />
          <p className="gm-serif mt-10 text-[1.9rem] leading-[1.15] text-white/90">
            Your bookings, your earnings
            <br />
            and your card.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-3" noValidate>
          {error ? (
            <p role="alert" className="rounded-xl bg-white/10 px-4 py-3 text-[0.88rem] text-white">
              {error}
            </p>
          ) : null}
          <label htmlFor="email" className="sr-only">
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Email address"
            className={input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="password" className="sr-only">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            className={input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" disabled={busy} className="gm-btn-light !h-[52px] w-full">
            {busy ? 'Signing in' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-[0.8rem] leading-relaxed text-white/45">
          New to the app? Your agent will set up your access.
        </p>
        <PoweredBy src={foWhite} tone="light" />
      </div>
    </div>
  );
}

/** "Powered by First Option", the agency operating system behind the app. */
export function PoweredBy({ src, tone = 'dark' }: { src: string; tone?: 'dark' | 'light' }) {
  return (
    <div className="mt-8 flex items-center justify-center gap-2.5">
      <span className={`text-[0.6rem] font-medium uppercase tracking-[0.24em] ${tone === 'light' ? 'text-white/40' : 'text-gm-mute'}`}>
        Powered by
      </span>
      <img src={src} alt="First Option" className="h-[15px] w-auto" draggable={false} />
    </div>
  );
}
