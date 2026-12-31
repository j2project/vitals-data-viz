/**
 * The rules, with no React: from health records to a list of readings and gaps.
 * Chart, table and text all get this one list. A gap is a piece of its own, and only a line piece can be joined.
 */
import { dayAfter, dayBefore, dayOf, daysApart, moment, onlyDate, toUtc } from './dates';
import { loincOf, toReading } from './reading';
import type { Observation } from './records';
import { decimalsUntil, show } from './units';
import type { Unit } from './units';

export type SeriesKey = 'blood-pressure' | 'heart-rate' | 'oxygen' | 'glucose' | 'weight';
export type Limit = 'under' | 'over' | 'at most' | 'at least';

/** In the unit shown. One side can be missing on the record, never both. */
export type Range =
  | { readonly low: number; readonly high: number }
  | { readonly low: number; readonly high?: never }
  | { readonly low?: never; readonly high: number };

export interface Reading {
  /** UTC. A record that has only a date keeps only a date. */
  readonly time: string;
  /** In the unit shown and not rounded. Two for blood pressure: top, bottom. */
  readonly values: readonly [number] | readonly [number, number];
  /** Value and unit as on the record. */
  readonly recorded: string;
  /** False: the lab can still change it. */
  readonly final: boolean;
  /** The record says only “under 40”. */
  readonly limit?: Limit;
  /** Only from the record. */
  readonly range?: Range;
  /** The record has a range, but not one that can be drawn. It isn’t the same as none. */
  readonly rangeUnread?: true;
  readonly record: string;
}

/**
 * Readings whose order nobody knows: of one time, or of a whole day when a record of that day has only the date.
 * Mostly there is just one.
 */
export interface Group {
  /** The time they share, or only the day. */
  readonly time: string;
  readonly by: 'time' | 'day';
  readonly readings: readonly [Reading, ...Reading[]];
}

/** Close enough to join. */
export interface Line {
  readonly kind: 'line';
  readonly groups: readonly [Group, Group, ...Group[]];
}
/** Alone, or with a value like “under 40”. */
export interface Point {
  readonly kind: 'point';
  readonly group: Group;
}
export interface Gap {
  readonly kind: 'gap';
  /** The first and the last day without a reading. */
  readonly from: string;
  readonly to: string;
  /** False: the record has something from these days, but nothing that can be used. */
  readonly empty: boolean;
}
export type Piece = Line | Point | Gap;

export type Reason =
  | 'entered in error'
  | 'cancelled'
  | 'no result yet'
  | 'unknown status'
  | 'no value'
  | 'no exact value for both numbers'
  | 'no whole date'
  | 'unknown unit'
  | 'a unit that doesn’t fit'
  | 'unknown sign before the value'
  | 'no code'
  | 'no ID'
  | 'not clear whose it is'
  | 'filed under another person'
  | 'the same record twice';

export interface LeftOut {
  readonly record: string;
  readonly reason: Reason;
  /** Null when the record has no whole date. */
  readonly time: string | null;
}

export interface Series {
  readonly key: SeriesKey;
  readonly unit: Unit;
  /** Enough that a number and the words beside it agree: 99.4 and not 99, when the range ends at 99. */
  readonly decimals: number;
  readonly longestGapInDays: number;
  readonly pieces: readonly Piece[];
  readonly leftOut: readonly LeftOut[];
}

export interface Kind {
  readonly key: SeriesKey;
  /** The LOINC codes of the records, each with the units that fit it. */
  readonly codes: ReadonlyMap<string, readonly Unit[]>;
  /** The codes of the two numbers, when one record holds two. */
  readonly parts?: readonly [string, string];
  readonly units: readonly [Unit, ...Unit[]];
  /** A choice for this demo, not a medical rule. */
  readonly longestGapInDays: number;
}

export const KINDS: readonly [Kind, ...Kind[]] = [
  {
    key: 'blood-pressure',
    codes: new Map([['85354-9', ['mmHg']]]),
    parts: ['8480-6', '8462-4'],
    units: ['mmHg'],
    longestGapInDays: 45,
  },
  {
    key: 'heart-rate',
    codes: new Map([['8867-4', ['/min']]]),
    units: ['/min'],
    longestGapInDays: 45,
  },
  {
    key: 'oxygen',
    codes: new Map([
      ['2708-6', ['%']],
      ['59408-5', ['%']],
    ]),
    units: ['%'],
    longestGapInDays: 45,
  },
  {
    key: 'glucose',
    codes: new Map<string, readonly Unit[]>([
      ['2345-7', ['mg/dL']],
      ['14749-6', ['mmol/L']],
    ]),
    units: ['mg/dL', 'mmol/L'],
    longestGapInDays: 120,
  },
  {
    key: 'weight',
    codes: new Map([['29463-7', ['kg', 'lb']]]),
    units: ['kg', 'lb'],
    longestGapInDays: 120,
  },
];

/** A record with only a date can be from any hour. Then nobody knows the order of that whole day. */
function groupsOf(readings: readonly Reading[]): readonly Group[] {
  const vague = new Set(readings.map((r) => r.time).filter(onlyDate)),
    groups: Group[] = [];
  for (const r of readings) {
    const day = dayOf(r.time),
      by = vague.has(day) ? 'day' : 'time',
      time = by === 'day' ? day : r.time,
      open = groups.at(-1);
    if (open?.time === time)
      groups[groups.length - 1] = { ...open, readings: [...open.readings, r] };
    else groups.push({ time, by, readings: [r] });
  }
  return groups;
}

function split(
  groups: readonly Group[],
  longestGapInDays: number,
  leftOut: readonly LeftOut[],
): readonly Piece[] {
  const pieces: Piece[] = [];
  let run: Group[] = [];
  const close = () => {
    const [first, second, ...rest] = run;
    if (first && second) pieces.push({ kind: 'line', groups: [first, second, ...rest] });
    else if (first) pieces.push({ kind: 'point', group: first });
    run = [];
  };
  groups.forEach((g, i) => {
    const before = groups[i - 1];
    if (before && daysApart(before.time, g.time) > longestGapInDays) {
      close();
      const from = dayAfter(before.time),
        to = dayBefore(g.time);
      const empty = !leftOut.some(({ time }) => time && dayOf(time) >= from && dayOf(time) <= to);
      pieces.push({ kind: 'gap', from, to, empty });
    }
    // Nobody knows where “under 40” really is, so no line can lead to it, away from it or past it.
    if (g.readings.some((r) => r.limit)) {
      close();
      pieces.push({ kind: 'point', group: g });
    } else run.push(g);
  });
  close();
  return pieces;
}

export function toSeries(
  records: readonly Observation[],
  kind: Kind,
  unit: Unit,
  patient: string,
): Series {
  const readings: Reading[] = [],
    leftOut: LeftOut[] = [],
    used = new Set<string>();
  for (const o of records) {
    // Another type of record belongs to another series. One without any code could belong here.
    if (o.code.coding?.length && !loincOf(o.code).some((code) => kind.codes.has(code))) continue;
    const found =
      o.id && used.has(o.id) ? 'the same record twice' : toReading(o, kind, unit, patient);
    if (typeof found === 'string')
      leftOut.push({ record: o.id ?? 'one', reason: found, time: toUtc(o.effectiveDateTime) });
    else {
      // Only a used one. After a record entered in error, its correction can come with the same ID.
      used.add(found.record);
      readings.push(found);
    }
  }
  // Readings of one time keep the order of the records.
  readings.sort((a, b) => moment(a.time) - moment(b.time));
  const { key, longestGapInDays } = kind;
  return {
    key,
    unit,
    decimals: decimalsFor(readings, unit),
    longestGapInDays,
    pieces: split(groupsOf(readings), longestGapInDays, leftOut),
    leftOut,
  };
}

export const groupsIn = (p: Piece | undefined): readonly Group[] => {
  if (p?.kind === 'line') return p.groups;
  return p?.kind === 'point' ? [p.group] : [];
};
export const readingsOf = (s: Series): readonly Reading[] =>
  s.pieces.flatMap((p) => groupsIn(p).flatMap((g) => g.readings));
export const gapsOf = (s: Series): readonly Gap[] => s.pieces.filter((p) => p.kind === 'gap');

/** “Under 40” with a range of 30 to 100 can be on either side of 30. That is an answer too, and not the same as inside. */
export type Side = 'above' | 'below' | 'inside' | 'unknown';

/** Where a reading stands to the range on its own record. Null without a range. */
export function sideOf(r: Reading, rounded = (v: number) => v): Side | null {
  if (!r.range) return null;
  const { limit } = r,
    [value, low = -Infinity, high = Infinity] = [r.values[0], r.range.low, r.range.high].map((v) =>
      v === undefined ? v : rounded(v),
    );
  if (value === undefined) return null;
  if (limit === 'under' || limit === 'at most') {
    if (limit === 'under' ? value <= low : value < low) return 'below';
    // None of these five can be less than zero, so a range that starts there is open below.
    return low <= 0 && value <= high ? 'inside' : 'unknown';
  }
  if (limit) {
    if (limit === 'over' ? value >= high : value > high) return 'above';
    return high === Infinity && value >= low ? 'inside' : 'unknown';
  }
  if (value < low) return 'below';
  return value > high ? 'above' : 'inside';
}

/** All readings of a series get the same number of decimals, so the chart, the table and the text say the same. */
function decimalsFor(readings: readonly Reading[], unit: Unit): number {
  const n = decimalsUntil(unit, (rounded) =>
    readings.every((r) => sideOf(r, rounded) === sideOf(r)),
  );
  // 0.2 and 0.4 aren’t both 0. One decimal more has to be enough, or it would claim too much.
  const hidden = [0, 1].some((part) => {
    const all = readings.flatMap((r) => r.values[part] ?? []),
      [low, high] = [Math.min(...all), Math.max(...all)];
    const alike = (d: number) => show(low, unit, d) === show(high, unit, d);
    return low < high && alike(n) && !alike(n + 1);
  });
  return hidden ? n + 1 : n;
}

/** Two labs can write one range in two units. It’s the same range when it reads the same. */
export const sameRange = (a: Range | undefined, b: Range | undefined, unit: Unit) =>
  (['low', 'high'] as const).every((side) => {
    const x = a?.[side],
      y = b?.[side];
    return x === undefined || y === undefined ? x === y : show(x, unit) === show(y, unit);
  });
