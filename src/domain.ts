/**
 * The rules, with no React: from health records to a list of readings and gaps.
 * Chart, table and text all get this one list. A gap is a piece of its own, so nothing can be drawn through it.
 */
import { dayAfter, dayBefore, daysApart, moment, toUtc } from './dates';
import type { Coded, Observation, Quantity } from './records';
import { convert, show, unitOf } from './units';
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

export type Piece =
  /** Two or more, close enough to join. */
  | { readonly kind: 'line'; readonly readings: readonly [Reading, Reading, ...Reading[]] }
  /** Alone, or a value like “under 40”. */
  | { readonly kind: 'point'; readonly reading: Reading }
  /** The first and the last day without a reading. */
  | { readonly kind: 'gap'; readonly from: string; readonly to: string };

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
  | 'filed under another person'
  | 'the same record twice';

export interface Series {
  readonly key: SeriesKey;
  readonly unit: Unit;
  readonly longestGapInDays: number;
  readonly pieces: readonly Piece[];
  readonly leftOut: readonly { readonly record: string; readonly reason: Reason }[];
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

const FINAL: ReadonlyMap<string, boolean> = new Map([
  ['final', true],
  ['amended', true],
  ['corrected', true],
  ['preliminary', false],
]);
const NOT_USED: ReadonlyMap<string, Reason> = new Map([
  ['entered-in-error', 'entered in error'],
  ['cancelled', 'cancelled'],
  ['registered', 'no result yet'],
]);
const LIMITS: ReadonlyMap<string, Limit> = new Map([
  ['<', 'under'],
  ['<=', 'at most'],
  ['>', 'over'],
  ['>=', 'at least'],
]);

const loincOf = (code: Coded) =>
  code.coding.filter((c) => c.system === 'http://loinc.org').map((c) => c.code);

const number = (q: Quantity | undefined) =>
  typeof q?.value === 'number' && Number.isFinite(q.value) ? q.value : null;

/** The value in the unit shown, if its own unit fits the code it came with. */
function valueIn(q: Quantity, unit: Unit, fits: readonly Unit[]): number | null {
  const own = unitOf(q),
    value = number(q);
  return own && value !== null && fits.includes(own) ? convert(value, own, unit) : null;
}

/** Only what the record brings. If one side can’t be read, or there are two ranges to choose from, there is none. */
function rangeOf(o: Observation, unit: Unit, fits: readonly Unit[]): Range | null {
  const [only, second] = o.referenceRange ?? [];
  if (!only || second) return null;
  const low = only.low && valueIn(only.low, unit, fits),
    high = only.high && valueIn(only.high, unit, fits);
  if (low === null || high === null) return null;
  if (low !== undefined && high !== undefined) return low <= high ? { low, high } : null;
  if (low !== undefined) return { low };
  return high === undefined ? null : { high };
}

const written = (q: Quantity) => `${q.comparator ?? ''}${q.value} ${q.unit ?? q.code ?? ''}`;

type Found = Pick<Reading, 'values' | 'recorded' | 'limit'>;

function twoNumbers(o: Observation, kind: Kind, parts: readonly [string, string], unit: Unit) {
  const [top, bottom] = parts.map((code) => {
    const same = (o.component ?? []).filter((c) => loincOf(c.code).includes(code));
    return same.length === 1 ? same[0]?.valueQuantity : undefined;
  });
  if (number(top) === null || number(bottom) === null || !top || !bottom)
    return 'no exact value for both numbers';
  if (top.comparator || bottom.comparator) return 'no exact value for both numbers';
  const a = valueIn(top, unit, kind.units),
    b = valueIn(bottom, unit, kind.units);
  if (a === null || b === null) return 'unknown unit';
  return { values: [a, b], recorded: `${top.value}/${written(bottom)}` } as const;
}

function oneNumber(o: Observation, unit: Unit, fits: readonly Unit[]): Found | Reason {
  const q = o.valueQuantity;
  if (!q || number(q) === null) return 'no value';
  if (!unitOf(q)) return 'unknown unit';
  const value = valueIn(q, unit, fits);
  if (value === null) return 'a unit that doesn’t fit';
  if (!q.comparator) return { values: [value], recorded: written(q) };
  const limit = LIMITS.get(q.comparator);
  if (!limit) return 'unknown sign before the value';
  return { values: [value], recorded: written(q), limit };
}

/** One record becomes a reading, or the reason why it can’t. */
function toReading(o: Observation, kind: Kind, unit: Unit, patient: string): Reading | Reason {
  if (o.subject.reference !== patient) return 'filed under another person';
  const final = FINAL.get(o.status);
  if (final === undefined) return NOT_USED.get(o.status) ?? 'unknown status';
  const time = toUtc(o.effectiveDateTime);
  if (!time) return 'no whole date';
  // A code for mass with a unit for moles contradicts itself. Nobody can tell which one is right.
  const fits = kind.units.filter((u) =>
    loincOf(o.code).every((code) => kind.codes.get(code)?.includes(u) ?? true),
  );
  const found = kind.parts ? twoNumbers(o, kind, kind.parts, unit) : oneNumber(o, unit, fits);
  if (typeof found === 'string') return found;
  const range = kind.parts ? null : rangeOf(o, unit, fits);
  const unread = !range && (o.referenceRange?.length ?? 0) > 0;
  return {
    ...found,
    time,
    final,
    record: o.id,
    ...(range && { range }),
    ...(unread && { rangeUnread: true }),
  };
}

function split(readings: readonly Reading[], longestGapInDays: number): readonly Piece[] {
  const pieces: Piece[] = [];
  let run: Reading[] = [];
  const close = () => {
    const [first, second, ...rest] = run;
    if (first && second) pieces.push({ kind: 'line', readings: [first, second, ...rest] });
    else if (first) pieces.push({ kind: 'point', reading: first });
    run = [];
  };
  readings.forEach((r, i) => {
    const before = readings[i - 1];
    if (before && daysApart(before.time, r.time) > longestGapInDays) {
      close();
      pieces.push({ kind: 'gap', from: dayAfter(before.time), to: dayBefore(r.time) });
    }
    // Nobody knows where “under 40” really is, so no line can lead to it, away from it or past it.
    if (r.limit) {
      close();
      pieces.push({ kind: 'point', reading: r });
    } else run.push(r);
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
    leftOut: { record: string; reason: Reason }[] = [],
    seen = new Set<string>();
  for (const o of records) {
    if (!loincOf(o.code).some((code) => kind.codes.has(code))) continue;
    const reading = seen.has(o.id) ? 'the same record twice' : toReading(o, kind, unit, patient);
    seen.add(o.id);
    if (typeof reading === 'string') leftOut.push({ record: o.id, reason: reading });
    else readings.push(reading);
  }
  // Two readings at one time keep the order of the records.
  readings.sort((a, b) => moment(a.time) - moment(b.time));
  const { key, longestGapInDays } = kind;
  return { key, unit, longestGapInDays, pieces: split(readings, longestGapInDays), leftOut };
}

export const readingsOf = (s: Series): readonly Reading[] =>
  s.pieces.flatMap((p) => (p.kind === 'line' ? p.readings : p.kind === 'point' ? [p.reading] : []));

export type Gap = Extract<Piece, { kind: 'gap' }>;
export const gapsOf = (s: Series): readonly Gap[] => s.pieces.filter((p) => p.kind === 'gap');

/** Where a reading stands to the range on its own record. Null when it’s inside, or when nobody can tell. */
export function outside({ values: [value], limit, range }: Reading): 'above' | 'below' | null {
  if (!range) return null;
  const { low = -Infinity, high = Infinity } = range;
  // “Under 40” is below 40 for sure. Whether it’s below 30, nobody knows.
  if (limit !== 'over' && limit !== 'at least' && (limit === 'under' ? value <= low : value < low))
    return 'below';
  if (limit !== 'under' && limit !== 'at most' && (limit === 'over' ? value >= high : value > high))
    return 'above';
  return null;
}

/** Two labs can write one range in two units. It’s the same range when it reads the same. */
export const sameRange = (a: Range | undefined, b: Range | undefined, unit: Unit) =>
  (['low', 'high'] as const).every((side) => {
    const x = a?.[side],
      y = b?.[side];
    return x === undefined || y === undefined ? x === y : show(x, unit) === show(y, unit);
  });
