/**
 * The words for one reading, one range and one gap. Chart, table, slider and text use the same ones.
 * They say what was measured and what wasn’t. Never a cause, a direction or what to do.
 */
import { dayWords, daysApart, yearOf } from '../dates';
import { groupsIn, readingsOf, sideOf } from '../domain';
import type { Gap, Group, Range, Reading, Series, SeriesKey } from '../domain';
import { show } from '../units';
import type { Unit } from '../units';

/** The dense view is for clinicians, the plain one for patients. Same readings, other words and sizes. */
export type View = 'dense' | 'plain';

interface Names {
  readonly dense: string;
  readonly plain: string;
  /** What the number means, for the plain view. */
  readonly means: string;
}
export const NAMES: Readonly<Record<SeriesKey, Names>> = {
  'blood-pressure': {
    dense: 'Blood pressure',
    plain: 'Blood pressure',
    means:
      'The top number is the pressure when the heart beats. The bottom number is the pressure between beats.',
  },
  'heart-rate': {
    dense: 'Heart rate',
    plain: 'Heart rate',
    means: 'How many times the heart beats in a minute.',
  },
  oxygen: {
    dense: 'Oxygen saturation',
    plain: 'Oxygen in the blood',
    means: 'How much oxygen the blood carries, compared with the most it could carry.',
  },
  glucose: {
    dense: 'Glucose',
    plain: 'Blood sugar (glucose)',
    means: 'How much sugar is in the blood, measured by a lab.',
  },
  weight: { dense: 'Body weight', plain: 'Weight', means: 'How much the body weighs.' },
};
/** The two numbers of a blood pressure, top first. */
export const PARTS: Readonly<Record<View, readonly [string, string]>> = {
  dense: ['Systolic', 'Diastolic'],
  plain: ['Top number', 'Bottom number'],
};

/* ---------- One reading ---------- */

/** How a number of this series is written. */
export type Style = Pick<Series, 'unit' | 'decimals'>;

export function withUnit(text: string, unit: Unit, view: View): string {
  if (unit === '%') return `${text}%`;
  if (unit === '/min') return view === 'plain' ? `${text} beats per minute` : `${text}/min`;
  return `${text} ${unit}`;
}

const number = (v: number, { unit, decimals }: Style) => show(v, unit, decimals);

/** “104”, “138/88”, “138 over 88” or “under 40”. */
export const valueWords = (r: Reading, s: Style, view: View) =>
  `${r.limit ? `${r.limit} ` : ''}${r.values.map((v) => number(v, s)).join(view === 'plain' ? ' over ' : '/')}`;
export const valueAndUnit = (r: Reading, s: Style, view: View) =>
  withUnit(valueWords(r, s, view), s.unit, view);

export const rangeWords = ({ low, high }: Range, s: Style) => {
  if (low === undefined) return `up to ${number(high, s)}`;
  return high === undefined
    ? `${number(low, s)} or more`
    : `${number(low, s)} to ${number(high, s)}`;
};
/** For the table: the range of one reading, or why there is nothing to see. */
export function rangeCell({ range, rangeUnread }: Reading, s: Style, view: View): string {
  if (range) return withUnit(rangeWords(range, s), s.unit, view);
  return rangeUnread ? 'can’t be drawn' : 'none';
}

/** What makes a reading different from the others, in words. The mark in the chart shows the same. */
export function flagWords(r: Reading): readonly string[] {
  const side = sideOf(r),
    out: string[] = [];
  if (side === 'above' || side === 'below') out.push(`${side} the range on the record`);
  if (side === 'unknown') out.push('nobody can tell if it’s in the range');
  return r.final ? out : [...out, 'not final'];
}

export const TOGETHER: Readonly<Record<Group['by'], string>> = {
  time: 'at the same time',
  day: 'on the same day',
};

/** The words beside a mark, from the longest wording to the shortest. All empty when there is nothing to say. */
export function markWords(r: Reading, s: Style, about: { breaks: boolean; together: string }) {
  const side = sideOf(r),
    where = side === 'above' || side === 'below' ? side : null;
  const say = (broken: boolean, place: string | null) =>
    [
      r.limit && valueWords(r, s, 'dense'),
      broken && 'not joined',
      place,
      r.final ? null : 'not final',
      about.together,
    ]
      .filter(Boolean)
      .join(', ');
  const long = where && `${where} the range`;
  return [...new Set([say(about.breaks, long), say(false, long), say(false, where)])];
}

/** The words for a range in the drawing, from the longest wording to the shortest. */
export const rangeLabels = (range: Range, s: Style): readonly string[] => {
  const words = rangeWords(range, s);
  return [`Example range ${words}`, `Range ${words}`, words];
};

/* ---------- A gap ---------- */

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const NO_READINGS = 'No readings';
/** A record that was left out is still a record, so “no readings” would be wrong. */
export const gapTitle = (g: Gap) => (g.empty ? NO_READINGS : 'No usable readings');
export const gapDates = (g: Gap, style: { year?: boolean; short?: boolean } = {}) =>
  g.from === g.to
    ? dayWords(g.from, style)
    : `${dayWords(g.from, style)} to ${dayWords(g.to, style)}`;
export const gapDays = (g: Gap) => daysApart(g.from, g.to) + 1;
export const gapLength = (g: Gap) => count(gapDays(g), 'day');

/* ---------- The slider ---------- */

export const severalYears = (all: readonly Reading[]) =>
  new Set([all[0], all.at(-1)].map((r) => r && yearOf(r.time))).size > 1;

/** What the slider says for a screen reader: “March 4, 128 over 82 mmHg”. A gap beside the reading is named too. */
export function readingAloud(s: Series, i: number): string {
  const all = readingsOf(s),
    r = all[i];
  if (!r) return 'No reading';
  const holds = (g: Group) => g.readings.includes(r),
    at = s.pieces.findIndex((p) => groupsIn(p).some(holds)),
    groups = groupsIn(s.pieces[at]),
    { readings, by } = groups.find(holds) ?? { readings: [r], by: 'time' };
  const without = (word: string, p = s.pieces[at + (word === 'then' ? 1 : -1)]) =>
    p?.kind === 'gap'
      ? [`${word} ${gapLength(p)} without a ${p.empty ? '' : 'usable '}reading`]
      : [];
  return [
    dayWords(r.time, { year: severalYears(all) }),
    valueAndUnit(r, s, 'plain').replace('%', ' percent'),
    ...flagWords(r),
    ...(readings.length > 1
      ? [`${readings.indexOf(r) + 1} of ${readings.length} ${TOGETHER[by]}`]
      : []),
    ...(groups[0]?.readings.includes(r) ? without('after') : []),
    ...(groups.at(-1)?.readings.includes(r) ? without('then') : []),
  ].join(', ');
}
