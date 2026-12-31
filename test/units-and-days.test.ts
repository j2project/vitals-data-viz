import { afterEach, describe, expect, it } from 'vitest';
import { clockWords, dayAfter, dayBefore, dayWords, daysApart, toUtc } from '../src/dates';
import { gapsOf, readingsOf, sideOf } from '../src/domain';
import { RECORDS } from '../src/records';
import { FACTORS, convert, show, smallestStep, unitOf } from '../src/units';
import type { Unit } from '../src/units';
import { summary } from '../src/words/series';
import { glucose, kindOf, seriesOf } from './make';

describe('units', () => {
  it('R9 converts glucose and weight with one factor for each pair', () => {
    expect(convert(180.156, 'mg/dL', 'mmol/L')).toBeCloseTo(10, 10);
    expect(convert(1, 'lb', 'kg')).toBe(0.45359237);
    // Without cleaning up it would be 99.08579999999999, and a little below a range that starts at 99.0858.
    expect(convert(5.5, 'mmol/L', 'mg/dL')).toBe(99.0858);
    expect(FACTORS).toHaveLength(2);
  });

  it.each(FACTORS)('R9 comes back to the same number: $one and $of', ({ one, of }) => {
    for (const value of [0.1, 5.5, 40, 99, 181.9]) {
      expect(convert(convert(value, of, one) ?? 0, one, of)).toBeCloseTo(value, 9);
      expect(convert(convert(value, one, of) ?? 0, of, one)).toBeCloseTo(value, 9);
    }
  });

  it('R10 refuses to turn one unit into another without a factor', () => {
    expect(convert(1, 'mg/dL', 'kg')).toBeNull();
    expect(convert(1, 'mmHg', '%')).toBeNull();
    expect(convert(7, 'kg', 'kg')).toBe(7);
  });

  it('R10 knows a unit by its code and system, not by its name', () => {
    const system = 'http://unitsofmeasure.org';
    expect(unitOf({ system, code: '[lb_av]' })).toBe('lb');
    for (const code of ['lb', 'MG/DL', 'constructor', ''])
      expect(unitOf({ system, code })).toBeNull();
    expect(unitOf({ code: 'kg' })).toBeNull();
    expect(unitOf({ system })).toBeNull();
  });

  it('R10 puts every reading of a series on the axis in one unit', () => {
    const inBoth = (['mg/dL', 'mmol/L'] as const).map((unit) =>
      readingsOf(seriesOf(RECORDS, 'glucose', unit)).map((r) => show(r.values[0], unit)),
    );
    expect(inBoth).toEqual([
      ['92', '104', '95', '101', '40', '101', '112', '97'],
      ['5.1', '5.8', '5.3', '5.6', '2.2', '5.6', '6.2', '5.4'],
    ]);
  });

  it('rounds only for the screen, and still shows a reading outside the range as outside', () => {
    expect([show(95.48, 'mg/dL'), show(5.25, 'mmol/L'), smallestStep('kg')]).toEqual([
      '95',
      '5.3',
      0.1,
    ]);
    for (const unit of ['mg/dL', 'mmol/L'] satisfies Unit[])
      for (const r of readingsOf(seriesOf(RECORDS, 'glucose', unit))) {
        const [value, low, high] = [r.values[0], r.range?.low ?? 0, r.range?.high ?? 0].map((v) =>
          Number(show(v, unit)),
        );
        const side = sideOf(r);
        if (side === 'above') expect(value).toBeGreaterThan(high ?? 0);
        if (side === 'below') expect(value).toBeLessThan(low ?? 0);
      }
  });
});

describe('days', () => {
  it('counts days and not hours', () => {
    expect(daysApart('2026-03-31T23:59:00Z', '2026-04-01T00:01:00Z')).toBe(1);
    expect(daysApart('2026-02-28', '2026-03-01')).toBe(1);
    expect(daysApart('2028-02-28', '2028-03-01')).toBe(2);
    expect([dayAfter('2026-12-31'), dayBefore('2026-03-01T05:00:00Z')]).toEqual([
      '2027-01-01',
      '2026-02-28',
    ]);
  });

  it('keeps a date without a time as it is, and turns a time into UTC', () => {
    expect(toUtc('2026-03-04')).toBe('2026-03-04');
    expect(clockWords('2026-03-04')).toBeNull();
    expect(toUtc('2026-03-04T23:30:00-08:00')).toBe('2026-03-05T07:30:00.000Z');
    expect(clockWords('2026-03-05T07:30:00.000Z')).toBe('07:30 UTC');
    expect(toUtc(undefined)).toBeNull();
    expect(dayWords('2026-03-04', { year: true, short: true })).toBe('Mar 4, 2026');
  });
});

describe('time zones', () => {
  const before = process.env.TZ;
  afterEach(() => {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  });

  // Minutes behind UTC on January 1. If they don’t match, the zone never changed and the test would prove nothing.
  it.each([
    ['America/Los_Angeles', 480],
    ['UTC', 0],
    ['Pacific/Kiritimati', -840],
  ])('R22 finds the same gap and the same words in %s', (zone, offset) => {
    process.env.TZ = zone;
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(offset);
    // Late in the evening in one zone is the next day in another.
    const s = seriesOf([
      glucose('2026-01-01T23:30:00-08:00', 90),
      glucose('2026-05-03T01:00:00+14:00', 91),
      glucose('2026-05-03T23:30:00Z', 92),
    ]);
    expect(gapsOf(s)).toEqual([]);
    expect(summary(s, 'dense').lead).toBe('3 readings from January 2 to May 3, 2026.');
    const later = seriesOf([
      glucose('2026-01-01T23:30:00-08:00', 90),
      glucose('2026-05-03T00:00:00Z', 91),
    ]);
    expect(gapsOf(later)).toEqual([
      { kind: 'gap', from: '2026-01-03', to: '2026-05-02', empty: true },
    ]);
    expect(gapsOf(seriesOf(RECORDS, 'blood-pressure'))).toEqual([
      { kind: 'gap', from: '2026-04-01', to: '2026-06-01', empty: true },
    ]);
    expect(kindOf('glucose').longestGapInDays).toBe(120);
  });
});
