/**
 * Days are counted in UTC, so a gap is the same on every computer.
 * Nothing here asks the computer for its time zone or its language.
 */
const DAY = 86_400_000;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** A whole date. If there is a time, its zone has to be there too, or it would mean another moment on each computer. */
const WHOLE =
  /^((?:19|20)\d{2})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2}))?$/;

/** The moment in UTC, or null when the text isn’t a whole and real date. A date without a time stays one. */
export function toUtc(text: string | undefined): string | null {
  const found = text === undefined ? null : WHOLE.exec(text);
  if (!found) return null;
  const [whole, year, month, date] = found;
  const day = new Date(`${year}-${month}-${date}T00:00:00Z`);
  // JavaScript turns February 31 into March 3 without a word.
  if (Number.isNaN(day.getTime()) || day.getUTCDate() !== Number(date)) return null;
  const exact = new Date(whole);
  if (Number.isNaN(exact.getTime())) return null;
  return whole.length === 10 ? whole : exact.toISOString();
}

export const moment = (time: string) => Date.parse(time);

const dayNumber = (time: string) => Math.floor(moment(time) / DAY);
const isoDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

/** From one day to another, whatever the hour. Monday evening to Tuesday morning is one day. */
export const daysApart = (a: string, b: string) => dayNumber(b) - dayNumber(a);
export const dayAfter = (time: string) => isoDay(dayNumber(time) + 1);
export const dayBefore = (time: string) => isoDay(dayNumber(time) - 1);
export const yearOf = (time: string) => new Date(time).getUTCFullYear();

export const monthName = (month: number, short = false) => {
  const name = MONTHS[month] ?? '';
  return short ? name.slice(0, 3) : name;
};

/** “April 1”, “Apr 1” or “April 1, 2026”. */
export function dayWords(time: string, { year = false, short = false } = {}): string {
  const d = new Date(time);
  const day = `${monthName(d.getUTCMonth(), short)} ${d.getUTCDate()}`;
  return year ? `${day}, ${d.getUTCFullYear()}` : day;
}

export const dayOf = (time: string) => time.slice(0, 10);
export const onlyDate = (time: string) => time.length === 10;
/** “08:10 UTC”, or null when the record has only the date. */
export const clockWords = (time: string) =>
  onlyDate(time) ? null : `${new Date(time).toISOString().slice(11, 16)} UTC`;
