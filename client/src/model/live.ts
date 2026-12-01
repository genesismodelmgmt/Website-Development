import { useEffect, useState } from 'react';

/**
 * One Server-Sent Events connection per open app, shared by every screen.
 * The server sends an "update" whenever this model's balance, card, diary or
 * documents change; each screen listening simply reloads its data.
 *
 * EventSource reconnects on its own after a dropped connection, and the app
 * also reloads when it comes back to the foreground, so nothing is missed.
 */
type Listener = (kind: string) => void;

const listeners = new Set<Listener>();
const statusListeners = new Set<(live: boolean) => void>();
let source: EventSource | null = null;
let live = false;

function setLive(next: boolean) {
  live = next;
  statusListeners.forEach((fn) => fn(next));
}

function ensureConnected() {
  if (source || typeof EventSource === 'undefined') return;
  source = new EventSource('/api/model/stream', { withCredentials: true });
  source.addEventListener('ready', () => setLive(true));
  source.addEventListener('update', (event) => {
    let kind = 'wallet';
    try {
      kind = JSON.parse((event as MessageEvent).data).kind ?? kind;
    } catch {
      // keep the default
    }
    listeners.forEach((fn) => fn(kind));
  });
  source.onerror = () => setLive(false);
}

function disconnectIfIdle() {
  if (listeners.size === 0 && source) {
    source.close();
    source = null;
    setLive(false);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') listeners.forEach((fn) => fn('resume'));
  });
}

/** Calls onChange whenever this model's data changes on the server. */
export function useLiveUpdates(onChange: Listener) {
  useEffect(() => {
    listeners.add(onChange);
    ensureConnected();
    return () => {
      listeners.delete(onChange);
      // Screens swap on navigation; give the next one a moment to subscribe.
      setTimeout(disconnectIfIdle, 1000);
    };
  }, [onChange]);
}

export function useLiveStatus(): boolean {
  const [state, setState] = useState(live);
  useEffect(() => {
    statusListeners.add(setState);
    setState(live);
    return () => {
      statusListeners.delete(setState);
    };
  }, []);
  return state;
}

/** Signing out closes the stream. */
export function closeLive() {
  listeners.clear();
  disconnectIfIdle();
}
