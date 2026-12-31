/**
 * Every sentence about a whole series. Like all words here they say what was measured and what wasn’t.
 */
import { dayWords, daysApart, yearOf } from '../dates';
import { KINDS, gapsOf, groupsIn, readingsOf, sameRange, sideOf } from '../domain';
import type { Gap, Group, LeftOut, Limit, Range, Reading, Series, SeriesKey } from '../domain';
import type { Unit } from '../units';
import {
  NAMES,
  NO_READINGS,
  PARTS,
  count,
  gapDates,
  gapDays,
  rangeWords,
  severalYears,
  valueAndUnit,
  withUnit,
} from './parts';
import type { View } from './parts';

const list = (items: readonly string[], word: string) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`;

/** One sentence that a person in a hurry can stop after: how many readings, from when to when, and when there are none. */
function lead(s: Series, all: readonly Reading[]): string {
  const first = all[0],
    last = all.at(-1);
  if (!first || !last) return s.leftOut.length > 0 ? 'No usable readings.' : `${NO_READINGS}.`;
  const year = severalYears(all),
    to = dayWords(last.time, { year: true }),
    n = count(all.length, 'reading');
  if (daysApart(first.time, last.time) === 0) return `${n} on ${to}.`;
  const span = `${n} from ${dayWords(first.time, { year })} to ${to}`,
    gaps = gapsOf(s);
  if (gaps.length === 0) return `${span}.`;
  if (gaps.length > 2) {
    const longest = gaps.reduce((a, b) => (gapDays(b) > gapDays(a) ? b : a));
    return `${span}, with ${gaps.length} gaps. The longest is from ${gapDates(longest, { year })}.`;
  }
  const from = (some: readonly Gap[], words: string) =>
    some.length > 0
      ? [
          `${words} from ${list(
            some.map((g) => gapDates(g, { year })),
            'or from',
          )}`,
        ]
      : [];
  const none = [
    ...from(
      gaps.filter((g) => g.empty),
      'none',
    ),
    ...from(
      gaps.filter((g) => !g.empty),
      'no usable ones',
    ),
  ];
  return `${span}, and ${list(none, 'and')}.`;
}

const LOW_LIMITS: readonly (Limit | undefined)[] = ['under', 'at most'];
const HIGH_LIMITS: readonly (Limit | undefined)[] = ['over', 'at least'];

/** The lowest and the highest of one number, only as far as they are known. “Under 40” counts as lower than 40. */
function ends(s: Series, all: readonly Reading[], part: 0 | 1, view: View) {
  const of = (r: Reading) => r.values[part] ?? r.values[0];
  const pick = (sign: 1 | -1, limits: typeof LOW_LIMITS, maybe: string) => {
    const end = all.reduce((a, b) => {
      const by = sign * (of(b) - of(a));
      return by < 0 || (by === 0 && limits.includes(b.limit)) ? b : a;
    });
    const words = valueAndUnit({ ...end, values: [of(end)] }, s, view);
    // With 38 and “under 40” on the record, 38 may not be the lowest.
    return !end.limit && all.some((r) => limits.includes(r.limit)) ? `${words} ${maybe}` : words;
  };
  const equal = all.every((r) => of(r) === of(all[0] ?? r));
  return {
    low: pick(1, LOW_LIMITS, 'or lower'),
    high: pick(-1, HIGH_LIMITS, 'or higher'),
    equal,
  };
}

function values(s: Series, all: readonly Reading[], view: View): readonly string[] {
  const say = (r: Reading) => valueAndUnit(r, s, view),
    groups = s.pieces.flatMap(groupsIn),
    [first, last] = [groups[0], groups.at(-1)];
  const [only, second] = all;
  if (!first || !last || !only) return [];
  if (!second) return [`${say(only)}.`];
  // Two readings of one time or one day are both the first, or both the last. With only one such group nobody knows either.
  const at = (g: Group) => list(g.readings.map(say), 'and'),
    were = (g: Group) => (g.readings.length > 1 ? 'were ' : 'was ');
  const plain = `The first ${were(first)}${at(first)}, the last ${last.readings.length > 1 ? 'were ' : ''}${at(last)}.`;
  const start =
    first === last ? [] : [view === 'plain' ? plain : `First ${at(first)}, last ${at(last)}.`];
  const top = ends(s, all, 0, view);
  if (only.values.length === 1) {
    const one = `Every one is ${top.low}${top.equal ? '' : ', rounded'}.`;
    return [...start, top.low === top.high ? one : `Lowest: ${top.low}, highest: ${top.high}.`];
  }
  const bottom = ends(s, all, 1, view);
  return [
    ...start,
    ...[top, bottom].map((e, i) => `${PARTS[view][i] ?? ''}: lowest ${e.low}, highest ${e.high}.`),
  ];
}

/** What stands out: “under 40”, a result that isn’t final, and readings whose order nobody knows. */
function special(s: Series, all: readonly Reading[]): readonly string[] {
  const out: string[] = [],
    year = severalYears(all);
  const days = (times: readonly string[]) =>
    list([...new Set(times.map((t) => dayWords(t, { year })))], 'and');
  const limits = all.filter((r) => r.limit),
    open = all.filter((r) => !r.final),
    [one] = limits;
  if (one && limits.length === 1)
    out.push(
      `The reading of ${days([one.time])} says only “${valueAndUnit(one, s, 'dense')}”, so no line goes to it or past it.`,
    );
  else if (one)
    out.push(
      `${limits.length} readings say only that the value is under or over a number, so no line goes to them or past them: ${days(limits.map((r) => r.time))}.`,
    );
  if (open.length > 0)
    out.push(
      open.length === 1
        ? `The reading of ${days(open.map((r) => r.time))} isn’t final.`
        : `${open.length} readings aren’t final: ${days(open.map((r) => r.time))}.`,
    );
  for (const by of ['time', 'day'] as const) {
    const groups = s.pieces.flatMap(groupsIn).filter((g) => g.by === by && g.readings.length > 1),
      n = groups.reduce((sum, g) => sum + g.readings.length, 0),
      on = days(groups.map((g) => g.time)),
      another = groups.length > 1 ? ' as another one' : '';
    if (n > 0)
      out.push(
        by === 'time'
          ? `${n} readings have the same time${another}, on ${on}.`
          : `${n} readings are on the same day${another}, ${on}. The record doesn’t say which came first.`,
      );
  }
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

/** “70 to 99 mg/dL, then 74 to 106 mg/dL from July 14”. Empty when no record has a range. */
export function rangesInWords(s: Series, view: View): string {
  const all = readingsOf(s),
    year = severalYears(all);
  return rangeRuns(all, s.unit)
    .map(({ range, since }, i) => {
      const said = withUnit(rangeWords(range, s), s.unit, view);
      return i === 0 ? said : `then ${said} from ${dayWords(since, { year })}`;
    })
    .join(', ');
}

function ranges(s: Series, all: readonly Reading[], view: View): readonly string[] {
  const odd = all.filter((r) => r.rangeUnread).length,
    unread = `${count(odd, 'reading comes', 'readings come')} with a range that can’t be drawn here.`;
  const said = rangesInWords(s, view);
  if (!said) return [odd > 0 ? unread : 'No range on the record.'];
  const n = (side: ReturnType<typeof sideOf>) => all.filter((r) => sideOf(r) === side).length;
  const without = n(null) - odd,
    [above, below, inside, unknown] = [n('above'), n('below'), n('inside'), n('unknown')];
  const out = [`Example range on the record: ${said}.`];
  if (without > 0) out.push(`${count(without, 'reading has', 'readings have')} no range.`);
  if (odd > 0) out.push(unread);
  if (unknown > 0)
    out.push(
      `For ${count(unknown, 'reading')} nobody can tell if ${unknown === 1 ? 'it’s' : 'they’re'} inside.`,
    );
  if (above + below > 0)
    out.push(
      `${list(
        [
          above > 0 && `${count(above, 'reading is', 'readings are')} above it`,
          below > 0 && `${count(below, 'reading is', 'readings are')} below it`,
        ].filter((x) => x !== false),
        'and',
      )}.`,
    );
  // Only about readings of which it’s known.
  else if (inside === all.length) out.push('No reading is outside it.');
  else if (inside > 0) out.push('None of the others is outside it.');
  return out;
}

/** Each record with its date, so somebody can look it up. */
export function leftOutWords(s: Series): string {
  const { leftOut } = s,
    all = readingsOf(s);
  if (leftOut.length === 0) return 'Nothing was left out.';
  const times = [...all, ...leftOut].map((x) => x.time).filter((t) => t !== null),
    year = all.length === 0 || new Set(times.map(yearOf)).size > 1;
  const name = ({ record, time }: LeftOut) =>
    time ? `${record} of ${dayWords(time, { year })}` : record;
  const said = [...new Set(leftOut.map((x) => x.reason))].map(
    (reason) => `${list(leftOut.filter((x) => x.reason === reason).map(name), 'and')}, ${reason}`,
  );
  return `${count(leftOut.length, 'record')} left out: ${said.join('; ')}.`;
}

/** Where the chart looked, for a series without a reading. */
const lookedFor = (s: Series) =>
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
  const all = readingsOf(s),
    means = view === 'plain' ? NAMES[s.key].means : null;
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
      ...special(s, all),
      ...ranges(s, all, view),
      leftOutWords(s),
    ],
  };
}
