import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { Notice } from '../components/ui';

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

  return (
    <div className="flex min-h-full flex-col bg-ink text-bone">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-10 pt-[max(3rem,env(safe-area-inset-top))]">
        <div>
          <p className="font-display text-2xl tracking-[0.16em]">GENESIS</p>
          <p className="mt-1 text-[0.6rem] uppercase tracking-[0.22em] text-bone/50">Model Management</p>
        </div>

        <div className="mt-auto pt-16">
          <h1 className="font-display text-[2.4rem] leading-[1.1]">Your bookings, your earnings, your card.</h1>
          <p className="mt-4 text-sm leading-relaxed text-bone/65">
            See your diary, watch fees land within a day of the job, and withdraw to your bank whenever you like.
          </p>
        </div>

        <form onSubmit={submit} className="mt-10 space-y-4" noValidate>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <div>
            <label htmlFor="email" className="mb-1.5 block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-bone/60">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="w-full rounded-sm border border-bone/20 bg-transparent px-3 py-3 text-bone outline-none placeholder:text-bone/30 focus:border-brass"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-bone/60">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="w-full rounded-sm border border-bone/20 bg-transparent px-3 py-3 text-bone outline-none focus:border-brass"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" disabled={busy} className="btn w-full bg-bone py-3.5 text-ink hover:bg-brass-soft">
            {busy ? 'Signing in' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs leading-relaxed text-bone/50">
          New to the app? Your agent sets up your access. Ask them, or email{' '}
          <a className="underline" href="mailto:bookings@genesismodelmgmt.co.uk">
            bookings@genesismodelmgmt.co.uk
          </a>
          .
        </p>
      </div>
    </div>
  );
}
