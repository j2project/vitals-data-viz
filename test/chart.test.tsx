import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Chart } from '../src/chart/Chart';
import { Table } from '../src/chart/Table';
import { gapWords, place } from '../src/chart/labels';
import { axisWords, bandsOf, layout } from '../src/chart/layout';
import { monthAxis, monthStep, niceStep, valueAxis } from '../src/chart/scale';
import { KINDS, readingsOf } from '../src/domain';
import type { Series } from '../src/domain';
import { RECORDS } from '../src/records';
import type { View } from '../src/words';
import { glucose, range, seriesOf } from './make';

const page = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const chart = (series: Series, view: View = 'dense', selected = 0) =>
  page(
    renderToStaticMarkup(
      <Chart series={series} view={view} selected={selected} onSelect={() => undefined} />,
    ),
  );
const table = (series: Series, view: View = 'dense') =>
  page(renderToStaticMarkup(<Table series={series} view={view} caption="Test" />));
const records = (d: Document) =>
  [...d.querySelectorAll('[data-record]')].map((e) => e.getAttribute('data-record'));
const words = (d: Document) => [...d.querySelectorAll('svg text')].map((t) => t.textContent);
const draw = (series: Series, view: View = 'dense', width = 1200) => {
  const d = layout(series, view, width);
  if (!d) throw new Error('nothing to draw');
  return d;
};

const every = KINDS.flatMap((kind) =>
  kind.units.map((unit) => [kind.key, unit, seriesOf(RECORDS, kind.key, unit)] as const),
);
/** A hundred readings with everything in them: two units, limits, open results, ranges, gaps and same times. */
const hundred = seriesOf(
  Array.from({ length: 100 }, (_, i) => {
    const day = new Date(Date.UTC(2020, 0, 1 + Math.floor(i / 2) * (i % 14 < 2 ? 160 : 21)));
    const value = 60 + ((i * 37) % 80);
    return glucose(day.toISOString(), value, {
      ...(i % 3 === 0 && range(70, 99)),
      ...(i % 11 === 0 && { status: 'preliminary' }),
      ...(i % 13 === 0 && {
        valueQuantity: {
          value,
          comparator: '<',
          unit: 'mg/dL',
          system: 'http://unitsofmeasure.org',
          code: 'mg/dL',
        },
      }),
    });
  }),
);
/** The word “not final” would stand on the edge of the range, if nothing stopped it. */
const near = seriesOf(
  [90, 96, 90].map((value, i) =>
    glucose(`2026-0${i + 1}-01`, value, {
      ...range(70, 99),
      ...(value === 96 && { status: 'preliminary' }),
    }),
  ),
);

describe('the same readings everywhere', () => {
  it.each(every)(
    'R13 has every reading of %s in %s in the table, in the same order',
    (_, __, s) => {
      const list = readingsOf(s).map((r) => r.record);
      expect(records(chart(s))).toEqual(list);
      expect(records(table(s))).toEqual(list);
    },
  );

  it('R13 holds for 100 of 100 readings, and for the gaps between them', () => {
    const list = readingsOf(hundred).map((r) => r.record);
    expect(list).toHaveLength(100);
    expect(records(chart(hundred))).toEqual(list);
    expect(records(table(hundred))).toEqual(list);
    const order = [...table(hundred).querySelectorAll('tbody tr')].map(
      (tr) => tr.getAttribute('data-record') ?? 'gap',
    );
    expect(order).toEqual(
      hundred.pieces.flatMap((p) => {
        if (p.kind === 'gap') return ['gap'];
        return p.kind === 'line' ? p.readings.map((r) => r.record) : [p.reading.record];
      }),
    );
    expect(order.filter((x) => x === 'gap').length).toBeGreaterThan(5);
  });

  it.each(every)('R18 shows the same readings of %s in %s in both views', (_, __, s) => {
    expect(records(chart(s, 'plain'))).toEqual(records(chart(s, 'dense')));
    expect(records(table(s, 'plain'))).toEqual(records(table(s, 'dense')));
    const places = (view: View) =>
      draw(s, view).marks.map((m) => [m.reading.record, m.shape, m.fill]);
    expect(places('plain')).toEqual(places('dense'));
  });
});

describe('the drawing', () => {
  it('R1 draws no line through a gap, and writes “No readings” and the dates into it', () => {
    const s = seriesOf(RECORDS, 'blood-pressure'),
      d = draw(s);
    const [gap] = d.gaps;
    for (const { joints } of d.paths)
      for (const [a, b] of joints)
        expect(b.x < (gap?.box.x ?? 0) || a.x > (gap?.box.x ?? 0) + (gap?.box.w ?? 0)).toBe(true);
    expect(d.paths).toHaveLength(4);
    const lines = ['No readings', 'April 1 to June 1', '62 days'];
    expect(gap?.words?.lines).toEqual(lines);
    expect(
      [...chart(s).querySelectorAll('[data-gap] text')].map((t) => t.textContent).join(' '),
    ).toMatch(/^No readings Apr(il)? 1 to June? 1/);
  });

  it.each([320, 390, 768, 1024, 1440])(
    'R1 finds room for the words in each gap at %d px',
    (width) => {
      for (const [, , s] of every)
        for (const view of ['dense', 'plain'] as const)
          // The card and the page take about 68 px.
          for (const g of draw(s, view, width - 68).gaps)
            expect(g.words?.lines.join(' ')).toMatch(/^No readings.* to /);
    },
  );

  it('R2 draws no line for a single reading', () => {
    const one = draw(seriesOf([glucose('2026-01-01', 90)]));
    expect([one.paths.length, one.marks.length]).toEqual([0, 1]);
    const d = draw(seriesOf(RECORDS, 'weight'));
    expect([d.paths.length, d.marks.length]).toEqual([1, 4]);
  });

  it('R3, R5 and R16 give special readings another mark and a word', () => {
    const d = draw(seriesOf(RECORDS));
    expect(d.marks.map((m) => `${m.shape} ${m.fill}`)).toEqual([
      'circle full',
      'diamond full',
      'circle full',
      'circle full',
      'diamond open',
      'circle full',
      'diamond full',
      'circle half',
    ]);
    expect(d.labels.map((l) => l.text)).toEqual([
      'above the range',
      'under 40, below the range',
      'above the range',
      'not final',
    ]);
    expect(d.unsaid).toBe(false);
  });

  it('R16 says it under the chart when a mark has no room for its word', () => {
    expect(draw(hundred, 'plain', 300).unsaid).toBe(true);
    expect(chart(hundred).body.textContent).toContain('Not every mark has room for its word.');
    expect(chart(seriesOf(RECORDS)).body.textContent).not.toContain('Not every mark');
  });

  it('puts a ring only around special marks, because rings made a tight line look dashed', () => {
    const rings = (s: Series) => chart(s).querySelectorAll('.c-ring').length;
    expect(rings(seriesOf(RECORDS, 'blood-pressure'))).toBe(0);
    expect(rings(seriesOf(RECORDS))).toBe(4);
  });

  it('R6 draws a band only when the record brings a range', () => {
    for (const [key, , s] of every) {
      const has = chart(s).querySelectorAll('.c-band').length;
      expect(has, key).toBe(key === 'glucose' ? 2 : 0);
    }
  });

  it('R7 makes a step where the range changes, and carries none across a gap', () => {
    const s = seriesOf([
      glucose('2026-01-01', 90, range(70, 99)),
      glucose('2026-02-01', 90, range(70, 99)),
      glucose('2026-03-01', 90, range(74, 106)),
      glucose('2026-04-01', 90),
      glucose('2026-12-01', 90, range(74, 106)),
    ]);
    expect(bandsOf(s.pieces, 'mg/dL')).toEqual([
      { range: { low: 70, high: 99 }, from: '2026-01-01', to: '2026-03-01' },
      { range: { low: 74, high: 106 }, from: '2026-03-01', to: '2026-04-01' },
      { range: { low: 74, high: 106 }, from: '2026-12-01', to: '2026-12-01' },
    ]);
    // The same range on both sides of a gap: two bands, and nothing between them.
    const days = ['2026-01-01', '2026-12-01'].map((day) => glucose(day, 90, range(70, 99)));
    expect(bandsOf(seriesOf(days).pieces, 'mg/dL').map(({ from, to }) => [from, to])).toEqual([
      ['2026-01-01', '2026-01-01'],
      ['2026-12-01', '2026-12-01'],
    ]);
  });

  it('R7 doesn’t make a step when one range is only written in another unit', () => {
    const d = draw(seriesOf(RECORDS));
    expect(d.bands).toHaveLength(2);
    expect(d.ranges.map((l) => l.text)).toEqual([
      'Example range 70 to 99',
      'Example range 74 to 106',
    ]);
  });

  it('R8 draws both numbers of each pressure and joins them', () => {
    const d = chart(seriesOf(RECORDS, 'blood-pressure'));
    expect(d.querySelectorAll('.c-stem')).toHaveLength(13);
    expect(d.querySelectorAll('.c-mark')).toHaveLength(26);
    expect(words(d)).toEqual(expect.arrayContaining(['Systolic', 'Diastolic']));
  });

  it('R22 shows two readings of one time, and joins them to their neighbors but not to each other', () => {
    const at = '2026-01-10T08:00:00Z';
    const d = draw(
      seriesOf([
        glucose('2026-01-01', 90),
        glucose(at, 97),
        glucose(at, 95),
        glucose('2026-01-20', 92),
      ]),
    );
    const joints = d.paths.flatMap((p) => p.joints);
    expect(joints).toHaveLength(4);
    expect(joints.every(([a, b]) => b.x > a.x)).toBe(true);
    expect(d.labels.map((l) => l.text)).toEqual(['2 at the same time']);
    // The same value too: side by side, or one would hide the other.
    const [a, b] = draw(seriesOf([glucose(at, 97), glucose(at, 97)])).marks;
    expect((b?.x ?? 0) - (a?.x ?? 0)).toBeGreaterThan(2 * 4.5);
  });

  it('R15 hides the drawing from screen readers and names the reading on the slider', () => {
    const d = chart(seriesOf(RECORDS, 'blood-pressure'), 'dense', 3);
    expect(d.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    const slider = d.querySelector('input[type="range"]');
    expect(slider?.getAttribute('aria-valuetext')).toBe('March 4, 128 over 82 mmHg');
    expect(slider?.getAttribute('max')).toBe('13');
    expect(d.querySelector(`label[for="${slider?.id ?? ''}"]`)?.textContent).toBe(
      'Go through the readings',
    );
  });

  it('R4 draws no empty axis without readings', () => {
    const empty = seriesOf([]);
    expect(layout(empty, 'dense', 720)).toBeNull();
    expect(chart(empty).querySelector('svg')).toBeNull();
  });

  it('draws 200 readings', () => {
    const many = seriesOf(
      Array.from({ length: 200 }, (_, i) =>
        glucose(new Date(Date.UTC(2020, 0, 1 + i * 10)).toISOString(), 90 + (i % 9)),
      ),
    );
    expect(draw(many).marks).toHaveLength(200);
  });
});

describe('the axis', () => {
  it('R11 starts where the values need it, and has its lowest and highest value on it', () => {
    expect(valueAxis([79, 142], 1)).toEqual({
      from: 60,
      to: 160,
      steps: [60, 80, 100, 120, 140, 160],
    });
    for (const [, , s] of every) {
      const d = draw(s),
        all = readingsOf(s).flatMap((r) => r.values);
      expect(d.steps.length).toBeGreaterThan(2);
      expect(Number(d.steps[0]?.words)).toBeLessThanOrEqual(Math.min(...all));
      expect(Number(d.steps.at(-1)?.words)).toBeGreaterThanOrEqual(Math.max(...all));
    }
  });

  it('R11 leaves room above and below when all values are equal', () => {
    const { from, to } = valueAxis([97, 97, 97], 1);
    expect([from, to]).toEqual([95, 99]);
    expect(valueAxis([82.1, 82.2], 0.1).to - valueAxis([82.1, 82.2], 0.1).from).toBeGreaterThan(3);
  });

  it('R11 says when the axis doesn’t start at zero', () => {
    expect(axisWords(seriesOf(RECORDS, 'oxygen'))).toMatch(/ and doesn’t start at zero\.$/);
    expect(axisWords(seriesOf([glucose('2026-01-01', 0), glucose('2026-01-02', 90)]))).toBe(
      'The axis runs from 0 to 100 mg/dL.',
    );
  });

  it('R11 has no numbers below zero for things that can’t be', () => {
    expect(valueAxis([0, 1], 1).from).toBe(0);
    expect(valueAxis([-3, 4], 1).from).toBeLessThan(-2);
  });

  it('R3 leaves room below “under 40”', () =>
    expect(Number(draw(seriesOf(RECORDS)).steps[0]?.words)).toBeLessThan(40));

  it('counts in steps that people can count in', () => {
    expect([63, 10, 2, 0.7].map((span) => niceStep(span, 5, 0.1))).toEqual([20, 2, 0.5, 0.2]);
    // Half a heartbeat can’t be shown, so the steps don’t get finer than one.
    expect(niceStep(2, 5, 1)).toBe(1);
  });

  it('writes whole numbers as whole numbers', () => {
    const words = draw(seriesOf(RECORDS, 'weight')).steps.map((s) => s.words);
    expect(words.join()).toMatch(/^\d+(,\d+)+$/);
  });

  it('has whole months, and leaves names out when they don’t fit', () => {
    const { months, to } = monthAxis('2025-11-30', '2026-02-01T00:00:00Z');
    expect(months.map((m) => m.month)).toEqual([10, 11, 0, 1]);
    expect(to).toBe(Date.UTC(2026, 2, 1));
    expect([90, 25, 15, 4, 1].map((w) => monthStep(w, 30))).toEqual([1, 2, 2, 12, 36]);
  });
});

describe('words in the drawing', () => {
  const gap = { kind: 'gap', from: '2026-04-01', to: '2026-06-01' } as const;
  const box = (w: number, h = 280) => ({ x: 0, y: 0, w, h });
  it('R1 stacks or turns the words of a narrow gap, and leaves them out only when nothing fits', () => {
    const how = (w: number, h?: number) => gapWords(gap, box(w, h), 13, { year: false });
    expect([200, 95, 60, 25].map((w) => how(w)?.how)).toEqual([
      'wide',
      'stacked',
      'turned',
      'turned',
    ]);
    expect(how(25)?.lines).toEqual(['No readings, Apr 1 to Jun 1']);
    expect(how(10)).toBeNull();
    expect(gapWords(gap, box(200), 13, { year: false, turn: true })?.how).toBe('turned');
  });

  it.each([252, 322, 700, 956, 1200])(
    'R20 puts no word on a reading, a line, an edge or another word at %d px',
    (width) => {
      for (const [key, unit, s] of [
        ...every,
        ['100 readings', 'mg/dL', hundred] as const,
        ['near the edge', 'mg/dL', near] as const,
      ])
        for (const view of ['dense', 'plain'] as const) {
          const d = draw(s, view, width),
            all = [...d.names, ...d.labels, ...d.ranges];
          const dots = [
            ...d.marks.flatMap((m) => m.ys.map((y) => ({ x: m.x, y }))),
            ...d.paths
              .flatMap((p) => p.joints)
              .flatMap(([a, b]) =>
                Array.from({ length: 200 }, (_, i) => ({
                  x: a.x + ((b.x - a.x) * i) / 199,
                  y: a.y + ((b.y - a.y) * i) / 199,
                })),
              ),
            ...d.bands.flatMap((b) =>
              b.edges.flatMap((y) =>
                Array.from({ length: 200 }, (_, i) => ({ x: b.x + (b.w * i) / 199, y })),
              ),
            ),
          ];
          const covers = all.filter(({ box: a }, i) =>
            [
              dots.some((p) => p.x > a.x && p.x < a.x + a.w && p.y > a.y && p.y < a.y + a.h),
              all.some(
                ({ box: b }, j) =>
                  i !== j &&
                  a.x < b.x + b.w &&
                  b.x < a.x + a.w &&
                  a.y < b.y + b.h &&
                  b.y < a.y + a.h,
              ),
            ].some(Boolean),
          );
          expect(
            covers.map((l) => l.text),
            `${key} in ${unit}, ${view}`,
          ).toEqual([]);
        }
    },
  );

  it('puts no words on a reading, or outside the drawing', () => {
    const label = { text: 'x', box: box(10, 10) };
    expect(place([label], [], box(100, 100))).toBe(label);
    expect(place([label], [{ x: 5, y: 5, w: 1, h: 1 }], box(100, 100))).toBeNull();
    expect(place([label], [], box(9, 9))).toBeNull();
  });
});
