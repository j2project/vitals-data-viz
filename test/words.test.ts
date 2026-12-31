import { describe, expect, it } from 'vitest';
import { readAddress, writeAddress } from '../src/address';
import { axisWords } from '../src/chart/axis';
import { KINDS, readingsOf } from '../src/domain';
import { RECORDS } from '../src/records';
import { lineRule } from '../src/words/drawing';
import { NAMES, flagWords, rangeWords, readingAloud, valueAndUnit } from '../src/words/parts';
import type { View } from '../src/words/parts';
import { summary } from '../src/words/series';
import { glucose, range, seriesOf, under } from './make';
import { NOT_SAID } from './not-said';

const VIEWS: readonly View[] = ['dense', 'plain'];
const text = (records: Parameters<typeof seriesOf>[0], view: View = 'dense') => {
  const { lead, rest } = summary(seriesOf(records), view);
  return [lead, ...rest].join(' ');
};

describe('the text of a series', () => {
  it('R14 says how many readings there are, from when to when, and when there are none', () => {
    const { lead, rest } = summary(seriesOf(RECORDS, 'blood-pressure'), 'dense');
    expect(lead).toBe(
      '13 readings from January 6 to December 8, 2026, and none from April 1 to June 1.',
    );
    expect(rest).toEqual([
      'First 138/88 mmHg, last 128/79 mmHg.',
      'Systolic: lowest 126 mmHg, highest 142 mmHg.',
      'Diastolic: lowest 79 mmHg, highest 90 mmHg.',
      'No range on the record.',
      'Nothing was left out.',
    ]);
  });

  it('R14 names first, last, lowest, highest, ranges and what stands out', () => {
    const { lead, rest } = summary(seriesOf(RECORDS), 'plain');
    expect(lead).toBe('8 readings from January 13 to December 22, 2026.');
    expect(rest).toEqual([
      'No gap longer than 120 days.',
      'The first was 92 mg/dL, the last 97 mg/dL.',
      'Lowest: under 40 mg/dL, highest: 112 mg/dL.',
      'The reading of August 4 says only “under 40 mg/dL”, so no line goes to it or past it.',
      'The reading of December 22 isn’t final.',
      'Example range on the record: 70 to 99 mg/dL, then 74 to 106 mg/dL from July 14.',
      '2 readings are above it and 1 reading is below it.',
      'Nothing was left out.',
    ]);
  });

  it('R14 names both gaps of the weight, and counts them when there are more', () => {
    expect(summary(seriesOf(RECORDS, 'weight'), 'dense').lead).toBe(
      '4 readings from January 12 to December 7, 2026, and none from March 10 to August 2 or from August 4 to December 6.',
    );
    const years = ['2023-01-01', '2024-01-01', '2025-01-01', '2026-06-01'];
    expect(text(years.map((t) => glucose(t, 90)))).toContain(
      '4 readings from January 1, 2023 to June 1, 2026, with 3 gaps. The longest is from January 2, 2025 to May 31, 2026.',
    );
  });

  it('R14 stays right with one reading, one day, or one value', () => {
    expect(text([glucose('2026-01-01', 90)])).toBe(
      '1 reading on January 1, 2026. 90 mg/dL. No range on the record. Nothing was left out.',
    );
    const day = ['08', '09'].map((h) => glucose(`2026-01-01T${h}:00:00Z`, 90));
    expect(text(day)).toContain('2 readings on January 1, 2026.');
    expect(text(day)).toContain('Every one is 90 mg/dL.');
  });

  it('R14 doesn’t claim a lowest or highest value that nobody knows', () => {
    const [a, b] = [glucose('2026-01-01', 38), glucose('2026-01-02', 90)];
    expect(text([a, b, under('2026-01-03', 40)])).toContain('Lowest: 38 mg/dL or lower,');
    expect(text([a, b, under('2026-01-03', 38)])).toContain('Lowest: under 38 mg/dL,');
    expect(text([a, b, under('2026-01-03', 80, '>')])).toContain('highest: 90 mg/dL or higher.');
    expect(text([a, b, under('2026-01-03', 90, '>=')])).toContain('highest: at least 90 mg/dL.');
    expect(text([under('2026-01-01', 40), under('2026-01-02', 40), b])).toContain(
      '2 readings say only that the value is under or over a number, so no line goes to them or past them: January 1 and January 2.',
    );
  });

  it('R4 says how many records were left out, and why', () => {
    expect(text(RECORDS)).toContain('Nothing was left out.');
    expect(summary(seriesOf(RECORDS, 'heart-rate'), 'dense').rest).toContain(
      '1 record left out: hr-05 of March 17, entered in error.',
    );
    const wrong = (status: string) => glucose('2026-01-01', 90, { status });
    const [a, b, c] = [wrong('cancelled'), wrong('entered-in-error'), wrong('cancelled')];
    expect(text([a, b, c])).toBe(
      `No usable readings. Looked for glucose (LOINC 2345-7, 14749-6) on this person’s record. 3 records left out: ${a.id} of January 1, 2026 and ${c.id} of January 1, 2026, cancelled; ${b.id} of January 1, 2026, entered in error.`,
    );
  });

  it('R5 and R22 say which readings aren’t final, and which have the same time', () => {
    const open = ['2026-01-01', '2026-01-02'].map((t) => glucose(t, 90, { status: 'preliminary' }));
    expect(text(open)).toContain('2 readings aren’t final: January 1 and January 2.');
    expect(summary(seriesOf(RECORDS, 'oxygen'), 'dense').rest).toContain(
      '2 readings have the same time, on August 11.',
    );
  });

  it('R6 says when there is no range, and when only some readings have one', () => {
    expect(text([glucose('2026-01-01', 90)])).toContain('No range on the record.');
    const some = text([glucose('2026-01-01', 90, range(70, 99)), glucose('2026-01-02', 90)]);
    expect(some).toContain('1 reading has no range. None of the others is outside it.');
    // A range that can’t be read is still a range on the record.
    const odd = glucose('2026-01-03', 90, range(70, 99, 'g/L'));
    expect(text([odd])).toContain('1 reading comes with a range that can’t be drawn here.');
    expect(text([odd])).not.toContain('No range');
    const both = text([glucose('2026-01-01', 90, range(70, 99)), odd]);
    expect(both).toContain('1 reading comes with a range that can’t be drawn here.');
    expect(both).not.toContain('no range');
    expect(rangeWords({ low: 95 }, { unit: '%', decimals: 0 })).toBe('95 or more');
    expect(rangeWords({ high: 99 }, { unit: 'mg/dL', decimals: 0 })).toBe('up to 99');
  });
});

describe('one reading', () => {
  it('R15 names a reading the way a person would say it', () => {
    expect(readingAloud(seriesOf(RECORDS, 'blood-pressure'), 3)).toBe('March 4, 128 over 82 mmHg');
    expect(readingAloud(seriesOf(RECORDS, 'oxygen'), 8)).toBe(
      'August 11, 95 percent, 2 of 2 at the same time',
    );
    const sugar = seriesOf(RECORDS);
    expect(readingAloud(sugar, 4)).toBe('August 4, under 40 mg/dL, below the range on the record');
    expect(readingAloud(sugar, 7)).toBe('December 22, 97 mg/dL, not final');
    expect(readingAloud(sugar, 99)).toBe('No reading');
  });

  it('R9 never shows a value without its unit', () => {
    for (const kind of KINDS)
      for (const unit of kind.units)
        for (const view of VIEWS) {
          const s = seriesOf(RECORDS, kind.key, unit);
          for (const r of readingsOf(s)) {
            expect(valueAndUnit(r, s, view)).toMatch(
              /(mmHg|\/min|beats per minute|%|mg\/dL|mmol\/L|kg|lb)$/,
            );
          }
        }
  });
});

describe('what it never says', () => {
  it('R19 says nothing about cause, treatment or what to do', () => {
    expect('The value is high because of the dose').toMatch(NOT_SAID);
    for (const kind of KINDS)
      for (const unit of kind.units)
        for (const view of VIEWS) {
          const s = seriesOf(RECORDS, kind.key, unit),
            { lead, means, rest } = summary(s, view),
            all = readingsOf(s);
          const said = [
            NAMES[kind.key][view],
            lead,
            means ?? '',
            ...rest,
            axisWords(s),
            lineRule(s),
            ...all.flatMap((r, i) => [readingAloud(s, i), ...flagWords(r)]),
          ];
          for (const sentence of said) expect(sentence).not.toMatch(NOT_SAID);
        }
  });
});

describe('the address', () => {
  it.each([
    ['', 'blood-pressure', 'mmHg', 'dense'],
    ['glucose', 'glucose', 'mg/dL', 'dense'],
    ['glucose?unit=mmol&view=plain', 'glucose', 'mmol/L', 'plain'],
    ['weight?view=dense&unit=lb', 'weight', 'lb', 'dense'],
    ['oxygen?from=mail', 'oxygen', '%', 'dense'],
  ])('R21 opens “%s”', (address, key, unit, view) =>
    expect(readAddress(address)).toMatchObject({ is: 'known', kind: { key }, unit, view }),
  );

  it.each([
    ['constructor', 'series'],
    ['__proto__', 'series'],
    ['Glucose', 'series'],
    ['glucose/', 'series'],
    ['<img src=x onerror=alert(1)>', 'series'],
    ['x'.repeat(100_000), 'series'],
    ['glucose?unit=kg', 'unit'],
    ['glucose?unit=', 'unit'],
    ['glucose?unit=constructor', 'unit'],
    ['glucose?view=%E0%A4%A', 'view'],
    ['weight?unit=lb&view=tiny', 'view'],
  ])('R21 says that it doesn’t know %.40s', (address, what) =>
    expect(readAddress(address)).toMatchObject({ is: 'unknown', what }),
  );

  it('R21 offers the closest chart that exists', () => {
    expect(readAddress('weight?unit=lb&view=tiny')).toMatchObject({
      instead: { kind: { key: 'weight' }, unit: 'lb', view: 'dense' },
    });
    expect(readAddress('nothing')).toMatchObject({ instead: { kind: { key: 'blood-pressure' } } });
  });

  it('R21 writes every address so that it can read it again', () => {
    for (const kind of KINDS)
      for (const unit of kind.units)
        for (const view of VIEWS) {
          const written = writeAddress({ kind, unit, view }).replace('#/', '');
          expect(readAddress(written)).toEqual({ is: 'known', kind, unit, view });
        }
  });
});
