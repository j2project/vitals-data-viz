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
): Observation => ({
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
