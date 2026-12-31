/** One health record becomes one reading, or the reason why it can’t. Nothing is guessed. */
import { toUtc } from './dates';
import type { Kind, Limit, Range, Reading, Reason } from './domain';
import type { Coded, Observation, Quantity } from './records';
import { convert, unitOf } from './units';
import type { Unit } from './units';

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

export const loincOf = ({ coding = [] }: Coded) =>
  coding.filter((c) => c.system === 'http://loinc.org').map((c) => c.code);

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

export function toReading(
  o: Observation,
  kind: Kind,
  unit: Unit,
  patient: string,
): Reading | Reason {
  if (!o.id) return 'no ID';
  // “Glucose” in words only could be any of several codes, so no series can claim it.
  if (!o.code.coding?.length) return 'no code';
  const whose = o.subject?.reference;
  if (whose !== patient) return whose ? 'filed under another person' : 'not clear whose it is';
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
