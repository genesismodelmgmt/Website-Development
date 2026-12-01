/**
 * The one place the model app asks what time it is. Clearing windows and
 * weekly card top-ups are all time based, and the test suite moves this clock
 * forward rather than waiting a day or a week.
 */
let offsetMs = 0;

export const clock = {
  now: (): Date => new Date(Date.now() + offsetMs),
  iso: (): string => new Date(Date.now() + offsetMs).toISOString(),
  /** Test hook. */
  advance: (ms: number): void => {
    offsetMs += ms;
  },
  reset: (): void => {
    offsetMs = 0;
  },
};

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
export const WEEK_MS = 7 * DAY_MS;
