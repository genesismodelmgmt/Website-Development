const gbp = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});

const gbpExact = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export const money = (pence: number, exact = false): string =>
  (exact ? gbpExact : gbp).format(pence / 100);

export function longDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function shortDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTime(value: string): string {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function dateRange(start: string | null, end: string | null): string {
  if (!start) return '—';
  if (!end || start === end) return longDate(start);

  const from = new Date(start);
  const to = new Date(end);
  const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();

  return sameMonth
    ? `${from.getDate()}–${to.getDate()} ${to.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
    : `${shortDate(start)} – ${shortDate(end)}`;
}

export function relativeTime(value: string): string {
  const then = new Date(value).getTime();
  const days = Math.round((Date.now() - then) / 86_400_000);

  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 0) return `in ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'}`;
  if (days < 30) return `${days} days ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  const years = (days / 365).toFixed(days < 730 ? 0 : 1);
  return `${years} year${years === '1' ? '' : 's'} ago`;
}

export const titleCase = (value: string): string =>
  value.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** "Tue 3 Dec", for booking lists. */
export function dayLabel(value: string | null | undefined): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "tomorrow at 13:56" style, for when money lands. */
export function whenLabel(value: string): string {
  const target = new Date(value);
  const now = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(target) - startOf(now)) / 86_400_000);
  const time = target.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `tomorrow at ${time}`;
  if (days === -1) return `yesterday at ${time}`;
  return `on ${dayLabel(value)} at ${time}`;
}

export const pence = (value: number): string => money(value, true);

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** "today", "tomorrow" or "Mon 7 Dec", for tight spaces. */
export function dayShort(value: string): string {
  const target = new Date(value);
  const now = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(target) - startOf(now)) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return dayLabel(value);
}

/** "4 to 5 December 2026", "30 November to 2 December 2026", or one date. */
export function spanLabel(start: string, end: string | null): string {
  const from = new Date(start);
  const full = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  if (!end || end === start) return full(from);
  const to = new Date(end);
  if (from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()) {
    return `${from.getDate()} to ${full(to)}`;
  }
  return `${from.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} to ${full(to)}`;
}
