/**
 * Every sentence about a series, and the words for one reading. Chart, table and slider use the same ones.
 * They say what was measured and what wasn’t. Never a cause, a direction or what to do.
 */
import { dayWords, daysApart, yearOf } from './dates';
import { KINDS, gapsOf, outside, readingsOf, sameRange } from './domain';
import type { Gap, Limit, Range, Reading, Series, SeriesKey } from './domain';
import { show } from './units';
import type { Unit } from './units';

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

export function withUnit(text: string, unit: Unit, view: View): string {
  if (unit === '%') return `${text}%`;
  if (unit === '/min') return view === 'plain' ? `${text} beats per minute` : `${text}/min`;
  return `${text} ${unit}`;
}

const pair = (values: Reading['values'], unit: Unit, view: View) =>
  values.map((v) => show(v, unit)).join(view === 'plain' ? ' over ' : '/');

/** “104”, “138/88”, “138 over 88” or “under 40”. */
export const valueWords = (r: Reading, unit: Unit, view: View) =>
  `${r.limit ? `${r.limit} ` : ''}${pair(r.values, unit, view)}`;

export const rangeWords = ({ low, high }: Range, unit: Unit) => {
  if (low === undefined) return `up to ${show(high, unit)}`;
  return high === undefined
    ? `${show(low, unit)} or more`
    : `${show(low, unit)} to ${show(high, unit)}`;
};

/** What makes a reading different from the others, in words. The mark in the chart shows the same. */
export function flagWords(r: Reading): readonly string[] {
  const side = outside(r);
  return [side && `${side} the range on the record`, r.final ? null : 'not final'].filter(
    (x) => x !== null,
  );
}

/** What the slider says for a screen reader: “March 4, 128 over 82 mmHg”. */
export function readingAloud(all: readonly Reading[], i: number, unit: Unit): string {
  const r = all[i];
  if (!r) return 'No reading';
  const year = severalYears(all),
    twins = all.filter((x) => x.time === r.time);
  return [
    dayWords(r.time, { year }),
    withUnit(valueWords(r, unit, 'plain'), unit, 'plain').replace('%', ' percent'),
    ...flagWords(r),
    ...(twins.length > 1 ? [`${twins.indexOf(r) + 1} of ${twins.length} at the same time`] : []),
  ].join(', ');
}

/* ---------- A gap ---------- */

export const NO_READINGS = 'No readings';
export const gapDates = (g: Gap, style: { year?: boolean; short?: boolean } = {}) =>
  g.from === g.to
    ? dayWords(g.from, style)
    : `${dayWords(g.from, style)} to ${dayWords(g.to, style)}`;
const gapDays = (g: Gap) => daysApart(g.from, g.to) + 1;
export const gapLength = (g: Gap) => count(gapDays(g), 'day');

/* ---------- The whole series ---------- */

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const severalYears = (all: readonly Reading[]) =>
  new Set([all[0], all.at(-1)].map((r) => r && yearOf(r.time))).size > 1;
const list = (items: readonly string[], word: string) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`;

/** One sentence that a person in a hurry can stop after: how many readings, from when to when, and when there are none. */
function lead(s: Series, all: readonly Reading[]): string {
  const first = all[0],
    last = all.at(-1);
  if (!first || !last) return `${NO_READINGS}.`;
  const year = severalYears(all),
    to = dayWords(last.time, { year: true }),
    n = count(all.length, 'reading');
  if (daysApart(first.time, last.time) === 0) return `${n} on ${to}.`;
  const span = `${n} from ${dayWords(first.time, { year })} to ${to}`;
  const gaps = gapsOf(s);
  if (gaps.length === 0) return `${span}.`;
  if (gaps.length < 3)
    return `${span}, and none from ${list(
      gaps.map((g) => gapDates(g, { year })),
      'or from',
    )}.`;
  const longest = gaps.reduce((a, b) => (gapDays(b) > gapDays(a) ? b : a));
  return `${span}, with ${gaps.length} gaps. The longest is from ${gapDates(longest, { year })}.`;
}

const LOW_LIMITS: readonly (Limit | undefined)[] = ['under', 'at most'];
const HIGH_LIMITS: readonly (Limit | undefined)[] = ['over', 'at least'];

/** The lowest and the highest of one number, only as far as they are known. “Under 40” counts as lower than 40. */
function ends(all: readonly Reading[], part: 0 | 1, unit: Unit, view: View) {
  const of = (r: Reading) => r.values[part] ?? r.values[0];
  const pick = (sign: 1 | -1, limits: typeof LOW_LIMITS, maybe: string) => {
    const end = all.reduce((a, b) => {
      const by = sign * (of(b) - of(a));
      return by < 0 || (by === 0 && limits.includes(b.limit)) ? b : a;
    });
    const words = withUnit(`${end.limit ? `${end.limit} ` : ''}${show(of(end), unit)}`, unit, view);
    // With 38 and “under 40” on the record, 38 may not be the lowest.
    return !end.limit && all.some((r) => limits.includes(r.limit)) ? `${words} ${maybe}` : words;
  };
  return [pick(1, LOW_LIMITS, 'or lower'), pick(-1, HIGH_LIMITS, 'or higher')] as const;
}
function values(s: Series, all: readonly Reading[], view: View): readonly string[] {
  const { unit } = s,
    [first, last] = [all[0], all.at(-1)];
  if (!first || !last || first === last)
    return first ? [`${withUnit(valueWords(first, unit, view), unit, view)}.`] : [];
  const say = (r: Reading) => withUnit(valueWords(r, unit, view), unit, view);
  const start =
    view === 'plain'
      ? `The first was ${say(first)}, the last ${say(last)}.`
      : `First ${say(first)}, last ${say(last)}.`;
  const [lowest, highest] = ends(all, 0, unit, view);
  if (first.values.length === 1)
    return [
      start,
      lowest === highest ? `Every one is ${lowest}.` : `Lowest: ${lowest}, highest: ${highest}.`,
    ];
  const [low, high] = ends(all, 1, unit, view),
    [top, bottom] = PARTS[view];
  return [
    start,
    `${top}: lowest ${lowest}, highest ${highest}.`,
    `${bottom}: lowest ${low}, highest ${high}.`,
  ];
}

function single(s: Series, all: readonly Reading[]): readonly string[] {
  const { unit } = s,
    out: string[] = [];
  const days = (rs: readonly Reading[]) =>
    list([...new Set(rs.map((r) => dayWords(r.time, { year: severalYears(all) })))], 'and');
  const limits = all.filter((r) => r.limit),
    open = all.filter((r) => !r.final),
    twins = all.filter((r, i) => all.some((x, j) => i !== j && x.time === r.time));
  if (limits.length === 1)
    out.push(
      `The reading of ${days(limits)} says only “${limits.map((r) => withUnit(valueWords(r, unit, 'dense'), unit, 'dense')).join('')}”.`,
    );
  else if (limits.length > 1)
    out.push(
      `${limits.length} readings say only that the value is under or over a number: ${days(limits)}.`,
    );
  if (open.length > 0)
    out.push(
      open.length === 1
        ? `The reading of ${days(open)} isn’t final.`
        : `${open.length} readings aren’t final: ${days(open)}.`,
    );
  if (twins.length > 0)
    out.push(
      `${twins.length} readings have the same time${twins.length > 2 ? ' as another one' : ''}, on ${days(twins)}.`,
    );
  return out;
}

/** The ranges on the record, in the order they appear, each with the day it starts. */
export function rangeRuns(all: readonly Reading[], unit: Unit) {
  const runs: { range: Range; since: string }[] = [];
  for (const r of all)
    if (r.range && !sameRange(runs.at(-1)?.range, r.range, unit))
      runs.push({ range: r.range, since: r.time });
  return runs;
}

function ranges(s: Series, all: readonly Reading[], view: View): readonly string[] {
  const { unit } = s,
    runs = rangeRuns(all, unit);
  const [first, ...later] = runs;
  const odd = all.filter((r) => r.rangeUnread).length,
    unread = `${count(odd, 'reading comes', 'readings come')} with a range that can’t be drawn here.`;
  if (!first) return [odd > 0 ? unread : 'No range on the record.'];
  const year = severalYears(all),
    say = (r: Range) => withUnit(rangeWords(r, unit), unit, view);
  const out = [
    `Example range on the record: ${[say(first.range), ...later.map((r) => `then ${say(r.range)} from ${dayWords(r.since, { year })}`)].join(', ')}.`,
  ];
  const without = all.filter((r) => !r.range && !r.rangeUnread).length,
    n = (side: 'above' | 'below') => all.filter((r) => outside(r) === side).length;
  const [above, below] = [n('above'), n('below')];
  if (without > 0) out.push(`${count(without, 'reading has', 'readings have')} no range.`);
  if (odd > 0) out.push(unread);
  if (above + below === 0) out.push('No reading is outside it.');
  else
    out.push(
      `${list(
        [
          above > 0 && `${count(above, 'reading is', 'readings are')} above it`,
          below > 0 && `${count(below, 'reading is', 'readings are')} below it`,
        ].filter((x) => x !== false),
        'and',
      )}.`,
    );
  return out;
}

export function leftOutWords({ leftOut }: Series): string {
  if (leftOut.length === 0) return 'Nothing was left out.';
  const reasons = [...new Set(leftOut.map((x) => x.reason))];
  const said = reasons.map((reason) =>
    reasons.length === 1
      ? reason
      : `${leftOut.filter((x) => x.reason === reason).length} ${reason}`,
  );
  return `${count(leftOut.length, 'record')} left out: ${said.join(', ')}.`;
}

/** Where the chart looked, for a series without a reading. */
export const lookedFor = (s: Series) =>
  `Looked for ${NAMES[s.key].dense.toLowerCase()} (LOINC ${codesOf(s.key).join(', ')}) on this person’s record.`;

export function codesOf(key: SeriesKey): readonly string[] {
  const kind = KINDS.find((k) => k.key === key);
  return kind ? [...kind.codes.keys(), ...(kind.parts ?? [])] : [];
}

export interface Text {
  /** One sentence that can stand alone, above the chart. */
  readonly lead: string;
  /** What the number is, for the plain view only. */
  readonly means: string | null;
  /** The rest, under the chart. */
  readonly rest: readonly string[];
}

export function summary(s: Series, view: View): Text {
  const all = readingsOf(s);
  const means = view === 'plain' ? NAMES[s.key].means : null;
  if (all.length === 0) return { lead: lead(s, all), means, rest: [lookedFor(s), leftOutWords(s)] };
  const noGap =
    gapsOf(s).length === 0 && all.length > 1
      ? [`No gap longer than ${s.longestGapInDays} days.`]
      : [];
  return {
    lead: lead(s, all),
    means,
    rest: [
      ...noGap,
      ...values(s, all, view),
      ...single(s, all),
      ...ranges(s, all, view),
      leftOutWords(s),
    ],
  };
}
