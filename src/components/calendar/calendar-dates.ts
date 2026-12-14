/** Calendar dates are ISO `YYYY-MM-DD` strings, computed in UTC so no time zone shifts a day. */
export type IsoDate = string;

const DAY = 86_400_000;

export function toDate(iso: IsoDate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
}

export function toIso(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

export function localToday(): IsoDate {
  const now = new Date();
  return toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(iso: IsoDate, n: number): IsoDate {
  return toIso(new Date(toDate(iso).getTime() + n * DAY));
}

export function addMonths(iso: IsoDate, n: number): IsoDate {
  const d = toDate(iso);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return toIso(target);
}

/** 0 = Monday … 6 = Sunday. */
export function weekday(iso: IsoDate): number {
  return (toDate(iso).getUTCDay() + 6) % 7;
}

export function startOfWeek(iso: IsoDate): IsoDate {
  return addDays(iso, -weekday(iso));
}

export function startOfMonth(iso: IsoDate): IsoDate {
  return `${iso.slice(0, 7)}-01`;
}

export function sameMonth(a: IsoDate, b: IsoDate): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

/** Every day of the Monday-first weeks that cover the month of `iso`. */
export function monthGrid(iso: IsoDate, weeks?: number): IsoDate[] {
  const first = startOfMonth(iso);
  const start = startOfWeek(first);
  const end = addDays(addMonths(first, 1), -1);
  const count = weeks ?? Math.ceil(((toDate(end).getTime() - toDate(start).getTime()) / DAY + 1) / 7);
  return Array.from({ length: count * 7 }, (_, i) => addDays(start, i));
}

export function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const f = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  return (iso: IsoDate) => f.format(toDate(iso));
}

/** "9 AM", "10:30 AM" for a decimal hour. */
export function formatClock(locale: string, hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: m ? "2-digit" : undefined,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
}
