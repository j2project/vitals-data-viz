/** Records that aren’t as tidy as the ones on the page. Most of these were faults that the first review found. */
import { describe, expect, it } from 'vitest';
import { KINDS, readingsOf } from '../src/domain';
import { RECORDS } from '../src/records';
import type { Observation } from '../src/records';
import type { View } from '../src/words/parts';
import { summary } from '../src/words/series';
import { glucose, hundred, quantity, range, seriesOf, under } from './make';
import { chart, draw, table } from './see';

const text = (records: readonly Observation[], view: View = 'dense') => {
  const { lead, rest } = summary(seriesOf(records), view);
  return [lead, ...rest].join(' ');
};
const rows = (records: readonly Observation[]) =>
  [...table(seriesOf(records)).querySelectorAll('tbody tr')].map((tr) => tr.textContent);
const slider = (records: readonly Observation[], i: number) =>
  chart(seriesOf(records), 'dense', i).querySelector('input')?.getAttribute('aria-valuetext');
const key = (d: Document) => d.querySelector('.chart__key')?.textContent ?? '';

describe('a break in the line', () => {
  it('R3 says why the line stops at “under 40”, under the chart and beside the mark', () => {
    const s = seriesOf(RECORDS);
    expect(summary(s, 'dense').rest).toContain(
      'The reading of August 4 says only “under 40 mg/dL”, so no line goes to it or past it.',
    );
    expect(draw(s).labels.map((l) => l.text)).toContain('under 40, not joined, below the range');
    // Beside a gap the gap is the reason, so the mark says nothing about a line.
    const alone = seriesOf([under('2026-01-31', 40), glucose('2026-08-01', 90)]);
    expect(draw(alone).labels.map((l) => l.text)).toEqual(['under 40']);
  });
});

describe('ranges', () => {
  it('R6 ends the range at the last reading that has one', () => {
    for (const second of [{}, range(70, 99, 'g/L')]) {
      const d = draw(
        seriesOf([glucose('2026-01-01', 90, range(70, 99)), glucose('2026-02-01', 90, second)]),
      );
      const [band] = d.bands,
        [a, b] = d.marks;
      expect(d.bands).toHaveLength(1);
      expect((band?.x ?? 0) + (band?.w ?? 0)).toBeLessThan((b?.x ?? 0) - d.r);
      expect((band?.x ?? 0) + (band?.w ?? 0)).toBeGreaterThan((a?.x ?? 0) + d.r);
    }
  });

  it.each([252, 322, 700, 1200])(
    'R6 draws no reading without a range inside the range of another one at %d px',
    (width) => {
      const d = draw(hundred, 'dense', width),
        ranged = d.marks.filter((m) => m.reading.range).map((m) => m.x);
      const inside = d.marks.filter(
        (m) =>
          !m.reading.range &&
          !ranged.includes(m.x) &&
          d.bands.some((b) => m.x > b.x && m.x < b.x + b.w),
      );
      expect(inside.map((m) => m.reading.record)).toEqual([]);
    },
  );

  it.each([
    ['under', under('2026-01-01', 40, '<', range(30, 100))],
    ['under', under('2026-01-01', 120, '<', range(70, 99))],
    ['at most', under('2026-01-01', 99, '<=', range(70, 99))],
    ['over', under('2026-01-01', 60, '>', range(70, 99))],
    ['at least', under('2026-01-01', 80, '>=', range(70, 99))],
  ])('R6 says when nobody can tell if “%s” is inside the range', (_, record) => {
    expect(text([record])).toContain('For 1 reading nobody can tell if it’s inside.');
    expect(text([record])).not.toContain('outside it');
    expect(rows([record])[0]).toContain('nobody can tell if it’s in the range');
    expect(text([record, glucose('2026-01-02', 90, range(70, 99))])).toContain(
      'None of the others is outside it.',
    );
  });

  it('R6 doesn’t say that a reading without a range is inside the range of another one', () => {
    const said = text([glucose('2026-01-01', 90, range(70, 99)), glucose('2026-01-02', 500)]);
    expect(said).toContain('1 reading has no range. None of the others is outside it.');
    expect(said).not.toContain('No reading is outside it.');
  });

  it('R6 the table says “can’t be drawn” and not “none” when the record has a range', () => {
    const cells = table(
      seriesOf([
        glucose('2026-01-01', 90, range(70, 99, 'g/L')),
        glucose('2026-01-02', 90),
        glucose('2026-01-03', 90, range(70, 99)),
      ]),
    ).querySelectorAll('tbody td:nth-of-type(2)');
    expect([...cells].map((td) => td.textContent)).toEqual([
      'can’t be drawn',
      'none',
      '70 to 99 mg/dL',
    ]);
  });
});

describe('what was left out', () => {
  const broken = glucose('2026-04-01', 90, { valueQuantity: quantity(90, 'g/L') });
  const around = [glucose('2026-01-01', 90), broken, glucose('2026-08-01', 91)];

  it('R4 names the record and its date', () => {
    expect(text(around)).toContain(`1 record left out: ${broken.id} of April 1, unknown unit.`);
    expect(summary(seriesOf(RECORDS, 'heart-rate'), 'dense').rest).toContain(
      '1 record left out: hr-05 of March 17, entered in error.',
    );
    const [a, b, c] = [
      glucose('2025-12-30', 90, { status: 'cancelled' }),
      glucose('2026-03', 90),
      glucose('2026-02-01', 90, { status: 'cancelled' }),
    ];
    expect(text([...around.slice(0, 1), a, b, c])).toContain(
      `3 records left out: ${a.id} of December 30, 2025 and ${c.id} of February 1, 2026, cancelled; ${b.id}, no whole date.`,
    );
  });

  it('R1 doesn’t write “No readings” where the record has one that can’t be used', () => {
    const s = seriesOf(around);
    expect(summary(s, 'dense').lead).toBe(
      '2 readings from January 1 to August 1, 2026, and no usable ones from January 2 to July 31.',
    );
    expect(draw(s).gaps[0]?.words?.lines[0]).toBe('No usable readings');
    expect(rows(around)[1]).toMatch(/^No usable readings January 2, 2026 to July 31, 2026/);
    expect(slider(around, 1)).toBe('August 1, 91 mg/dL, after 211 days without a usable reading');
  });

  it('R1 still writes “No readings” when the unusable record is outside the gap', () => {
    const outside = glucose('2026-08-02', 90, { status: 'cancelled' });
    const s = seriesOf([glucose('2026-01-01', 90), glucose('2026-08-01', 91), outside]);
    expect(draw(s).gaps[0]?.words?.lines[0]).toBe('No readings');
  });

  it('R4 says “No usable readings” when all of them were left out', () => {
    expect(summary(seriesOf([broken]), 'dense').lead).toBe('No usable readings.');
    expect(summary(seriesOf([]), 'dense').lead).toBe('No readings.');
  });

  it.each([
    ['no person', { subject: undefined }, 'not clear whose it is'],
    ['a person without a reference', { subject: {} }, 'not clear whose it is'],
    ['a code in words only', { code: {} }, 'no code'],
    ['no ID', { id: undefined }, 'no ID'],
  ])('R4 leaves out a record with %s, and says why', (_, missing, reason) => {
    // What FHIR allows to be missing, whatever our types say.
    const record = JSON.parse(
      JSON.stringify({ ...glucose('2026-01-02', 90), ...missing }),
    ) as Observation;
    const s = seriesOf([glucose('2026-01-01', 91), record]);
    expect(readingsOf(s)).toHaveLength(1);
    expect(s.leftOut.map((x) => x.reason)).toEqual([reason]);
  });

  it('R4 keeps a corrected record when the wrong one has the same ID and comes first', () => {
    const wrong = glucose('2026-01-01', 188, { status: 'entered-in-error' }),
      right = glucose('2026-01-01', 88, { id: wrong.id, status: 'corrected' });
    const s = seriesOf([wrong, right]);
    expect(readingsOf(s).map((r) => r.values[0])).toEqual([88]);
    expect(s.leftOut).toMatchObject([{ record: wrong.id, reason: 'entered in error' }]);
  });
});

describe('one day, and an order nobody knows', () => {
  const [before, day, late, after] = [
    glucose('2026-01-01', 90),
    glucose('2026-01-10', 97),
    glucose('2026-01-10T18:00:00Z', 95),
    glucose('2026-01-20', 92),
  ];

  it('R22 joins no reading of a day to another one when one of them has only a date', () => {
    for (const records of [
      [before, day, late, after],
      [before, late, day, after],
    ]) {
      const d = draw(seriesOf(records)),
        xs = d.marks.slice(1, 3).map((m) => m.x);
      // Both are joined to the day before and the day after, and stand above each other.
      expect(d.paths.flatMap((p) => p.joints)).toHaveLength(4);
      expect(xs[0]).toBe(xs[1]);
      expect(d.labels.map((l) => l.text)).toEqual(['2 on the same day']);
    }
  });

  it('R22 says “on the same day” and not “at the same time” when the record has only the day', () => {
    const two = [before, day, glucose('2026-01-10', 95), after];
    expect(text(two)).toContain(
      '2 readings are on the same day, January 10. The record doesn’t say which came first.',
    );
    expect(text(two)).not.toContain('same time');
    expect(slider(two, 1)).toBe('January 10, 97 mg/dL, 1 of 2 on the same day');
    expect(draw(seriesOf(two)).labels.map((l) => l.text)).toEqual(['2 on the same day']);
  });

  it('R22 keeps the order when both have a time', () => {
    const two = [glucose('2026-01-10T08:00:00Z', 97), late];
    expect(draw(seriesOf([before, ...two])).paths.flatMap((p) => p.joints)).toHaveLength(2);
    expect(text(two)).not.toContain('same day');
  });

  it('R22 calls no reading the first or the last when two could be', () => {
    expect(text([day, late, after])).toContain('First 97 mg/dL and 95 mg/dL, last 92 mg/dL.');
    expect(text([before, day, late], 'plain')).toContain(
      'The first was 90 mg/dL, the last were 97 mg/dL and 95 mg/dL.',
    );
    expect(text([day, late])).not.toMatch(/First \d|last \d/);
  });

  it('R22 draws the same whatever the order of the records, also with “under 40”', () => {
    const low = under('2026-01-10', 40);
    const joints = [
      [before, day, low, after],
      [before, low, day, after],
    ].map((records) => draw(seriesOf(records)).paths.flatMap((p) => p.joints).length);
    expect(joints).toEqual([0, 0]);
  });
});

describe('rounding', () => {
  it('R9 shows enough decimals that a number and the words beside it agree', () => {
    const above = [glucose('2026-01-01', 99.4, range(70, 99)), glucose('2026-01-02', 92)];
    expect(rows(above)[0]).toContain('99.4 mg/dL');
    expect(rows(above)[0]).toContain('above the range on the record');
    expect(rows(above)[0]).toContain('70 to 99 mg/dL');
    expect(rows(above)[1]).toContain('92 mg/dL');
    // 5.5 mmol/L is a little more than 99 mg/dL, and only the third decimal shows it.
    const s = seriesOf(
      [
        glucose('2026-01-01', 5.5, {
          code: { coding: [{ system: 'http://loinc.org', code: '14749-6' }] },
          valueQuantity: quantity(5.5, 'mmol/L'),
        }),
        glucose('2026-01-02', 99, range(70, 98.9)),
      ],
      'glucose',
      'mmol/L',
    );
    expect(table(s).body.textContent).toContain('5.495 mmol/L');
    expect(table(s).body.textContent).toContain('3.886 to 5.490 mmol/L');
  });

  it('R14 doesn’t call two values equal that only round to the same number', () => {
    expect(text([glucose('2026-01-01', 0.2), glucose('2026-01-02', 0.4)])).toContain(
      'Lowest: 0.2 mg/dL, highest: 0.4 mg/dL.',
    );
    // More than one decimal more would claim a precision that nobody has.
    expect(text([glucose('2026-01-01', 90.001), glucose('2026-01-02', 90.002)])).toContain(
      'Every one is 90 mg/dL, rounded.',
    );
    expect(text([glucose('2026-01-01', 90), glucose('2026-01-02', 90)])).toContain(
      'Every one is 90 mg/dL.',
    );
  });
});

describe('no room for the words', () => {
  const pressure = seriesOf(RECORDS, 'blood-pressure');

  it.each([1, 2])('says under the chart what has no room in it, letters times %d', (rem) => {
    for (const { key: name, units } of KINDS)
      for (const unit of units)
        for (const view of ['dense', 'plain'] as const)
          for (const width of [190, 252, 292, 322, 700, 1200]) {
            const d = draw(seriesOf(RECORDS, name, unit), view, width, rem),
              said = d.unsaid,
              where = `${name} in ${unit}, ${view}, ${width}`;
            for (const g of d.gaps)
              if (!g.words) expect(said, where).toMatch(/No readings from .* to .*, \d+ days\./);
            if (name === 'blood-pressure' && d.names.length < 2)
              expect(said, where).toMatch(/The upper line is .*, the lower one /);
            if (
              d.bands.length > 0 &&
              (d.ranges.length < 2 || !d.ranges.some((l) => /range/i.test(l.text)))
            )
              expect(said, where).toMatch(
                /The band is the example range on the record: (70 to 99|3\.9 to 5\.5) /,
              );
          }
  });

  it('says only what is missing', () => {
    expect(key(chart(pressure))).toBe('');
    expect(key(chart(hundred))).toContain('Not every mark has room for its word.');
    expect(key(chart(hundred))).not.toContain('upper line');
  });
});

describe('words that stand beside each other', () => {
  it('R13 has a space between date, time, value and flag in the table', () => {
    const row = [...table(seriesOf(RECORDS)).querySelectorAll('tbody tr')][4];
    expect([...(row?.children ?? [])].map((cell) => cell.textContent)).toEqual([
      'August 4, 2026 08:00 UTC',
      'under 40 mg/dL below the range on the record',
      '74 to 106 mg/dL',
      '<40 mg/dL gl-05',
    ]);
  });

  it('R15 the slider names the gap on both sides of it', () => {
    const s = seriesOf(RECORDS, 'blood-pressure');
    const said = [4, 5].map((i) =>
      chart(s, 'dense', i).querySelector('input')?.getAttribute('aria-valuetext'),
    );
    expect(said).toEqual([
      'March 31, 130 over 80 mmHg, then 62 days without a reading',
      'June 2, 142 over 90 mmHg, after 62 days without a reading',
    ]);
  });
});
