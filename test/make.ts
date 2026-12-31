import type { Observation, Quantity } from '../src/records';
import { KINDS, toSeries } from '../src/domain';
import type { Reading, SeriesKey } from '../src/domain';
import { PATIENT } from '../src/records';
import type { Unit } from '../src/units';

export const kindOf = (key: SeriesKey) => KINDS.find((k) => k.key === key) ?? KINDS[0];

export const quantity = (value: number, code: string): Quantity => ({
  value,
  unit: code,
  system: 'http://unitsofmeasure.org',
  code,
});

let n = 0;
/** A glucose result in mg/dL, unless the test says otherwise. */
export const glucose = (
  effectiveDateTime: string,
  value: number,
  rest: Partial<Observation> = {},
): Observation & { id: string } => ({
  resourceType: 'Observation',
  id: `test-${++n}`,
  status: 'final',
  code: { coding: [{ system: 'http://loinc.org', code: '2345-7' }] },
  subject: { reference: PATIENT },
  effectiveDateTime,
  valueQuantity: quantity(value, 'mg/dL'),
  ...rest,
});

export const range = (low?: number, high?: number, code = 'mg/dL') => ({
  referenceRange: [
    {
      ...(low !== undefined && { low: quantity(low, code) }),
      ...(high !== undefined && { high: quantity(high, code) }),
    },
  ],
});

export const seriesOf = (
  records: readonly Observation[],
  key: SeriesKey = 'glucose',
  unit: Unit = kindOf(key).units[0],
) => toSeries(records, kindOf(key), unit, PATIENT);

export const values = (readings: readonly Reading[]) => readings.map((r) => r.values[0]);

/** “<40” and the like: the lab knows only that the value is under or over this number. */
export const under = (
  time: string,
  value: number,
  comparator = '<',
  rest: Partial<Observation> = {},
) => glucose(time, value, { valueQuantity: { ...quantity(value, 'mg/dL'), comparator }, ...rest });

/** A hundred readings with everything in them: limits, open results, ranges, gaps and same times. */
export const hundred = seriesOf(
  Array.from({ length: 100 }, (_, i) => {
    const day = new Date(Date.UTC(2020, 0, 1 + Math.floor(i / 2) * (i % 14 < 2 ? 160 : 21)));
    const value = 60 + ((i * 37) % 80);
    return glucose(day.toISOString(), value, {
      ...(i % 3 === 0 && range(70, 99)),
      ...(i % 11 === 0 && { status: 'preliminary' }),
      ...(i % 13 === 0 && { valueQuantity: { ...quantity(value, 'mg/dL'), comparator: '<' } }),
    });
  }),
);
