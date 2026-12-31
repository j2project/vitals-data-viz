import { describe, expect, it } from 'vitest';
import { KINDS, gapsOf, groupsIn, readingsOf, sideOf, toSeries } from '../src/domain';
import type { Limit, Reading } from '../src/domain';
import { PATIENT, RECORDS } from '../src/records';
import type { Observation } from '../src/records';
import { glucose, kindOf, quantity, range, seriesOf, under, values } from './make';

const kinds = (s: ReturnType<typeof seriesOf>) => s.pieces.map((p) => p.kind);
const shown = (key: Parameters<typeof kindOf>[0]) => seriesOf(RECORDS, key);

describe('gaps', () => {
  it('R1 breaks the line when two readings are further apart than the series allows', () => {
    // 120 days is still a line, 121 is a gap.
    expect(kinds(seriesOf([glucose('2026-01-01', 90), glucose('2026-05-01', 91)]))).toEqual([
      'line',
    ]);
    const s = seriesOf([glucose('2026-01-01', 90), glucose('2026-05-02', 91)]);
    expect(kinds(s)).toEqual(['point', 'gap', 'point']);
    expect(gapsOf(s)).toEqual([{ kind: 'gap', from: '2026-01-02', to: '2026-05-01', empty: true }]);
  });

  it('R1 finds the gap in the made-up blood pressures: April 1 to June 1', () => {
    expect(kinds(shown('blood-pressure'))).toEqual(['line', 'gap', 'line']);
    expect(gapsOf(shown('blood-pressure'))).toEqual([
      { kind: 'gap', from: '2026-04-01', to: '2026-06-01', empty: true },
    ]);
  });

  it('R1 never has a line piece across a gap, in all five series and every unit', () => {
    const across = KINDS.flatMap((kind) =>
      kind.units.flatMap((unit) =>
        toSeries(RECORDS, kind, unit, PATIENT).pieces.flatMap((p) =>
          p.kind === 'line'
            ? p.groups.slice(1).filter((g, i) => {
                const before = p.groups[i];
                const days = before
                  ? (Date.parse(g.time) - Date.parse(before.time)) / 86_400_000
                  : 0;
                return days > kind.longestGapInDays + 1;
              })
            : [],
        ),
      ),
    );
    expect(across).toEqual([]);
  });

  it('R2 keeps a single reading as a point', () => {
    expect(kinds(seriesOf([glucose('2026-01-01', 90)]))).toEqual(['point']);
    expect(kinds(shown('weight'))).toEqual(['line', 'gap', 'point', 'gap', 'point']);
  });
});

describe('values that aren’t exact', () => {
  it('R3 never joins “under 40” to a line, and no line passes it', () => {
    const s = seriesOf([
      glucose('2026-01-01', 90),
      glucose('2026-01-02', 91),
      under('2026-01-03', 40),
      glucose('2026-01-04', 92),
      glucose('2026-01-05', 93),
    ]);
    expect(kinds(s)).toEqual(['line', 'point', 'line']);
    const [, middle] = s.pieces;
    expect(groupsIn(middle)[0]?.readings).toMatchObject([
      { limit: 'under', recorded: '<40 mg/dL' },
    ]);
  });

  it.each([
    ['<', 'under'],
    ['<=', 'at most'],
    ['>', 'over'],
    ['>=', 'at least'],
  ])('R3 reads “%s” as “%s”', (comparator, limit) =>
    expect(readingsOf(seriesOf([under('2026-01-01', 40, comparator)]))[0]?.limit).toBe(limit),
  );

  it('R3 leaves out a value with a sign it doesn’t know', () =>
    expect(seriesOf([under('2026-01-01', 40, '~')]).leftOut).toMatchObject([
      { reason: 'unknown sign before the value' },
    ]));

  it('R5 keeps a preliminary result, and says that it isn’t final', () => {
    const s = seriesOf([glucose('2026-01-01', 90, { status: 'preliminary' })]);
    expect(readingsOf(s)[0]?.final).toBe(false);
    expect(
      readingsOf(shown('glucose'))
        .filter((r) => !r.final)
        .map((r) => r.record),
    ).toEqual(['gl-08']);
  });

  it.each(['final', 'amended', 'corrected'])('R5 treats “%s” as final', (status) =>
    expect(readingsOf(seriesOf([glucose('2026-01-01', 90, { status })]))[0]?.final).toBe(true),
  );
});

describe('what is left out', () => {
  const day = '2026-01-01';
  const cases: readonly [string, Observation, string][] = [
    ['entered in error', glucose(day, 90, { status: 'entered-in-error' }), 'entered in error'],
    ['cancelled', glucose(day, 90, { status: 'cancelled' }), 'cancelled'],
    ['registered', glucose(day, 90, { status: 'registered' }), 'no result yet'],
    ['unknown', glucose(day, 90, { status: 'unknown' }), 'unknown status'],
    ['a status nobody knows', glucose(day, 90, { status: 'constructor' }), 'unknown status'],
    ['no value', glucose(day, 90, { valueQuantity: {} }), 'no value'],
    ['a value that isn’t a number', glucose(day, NaN), 'no value'],
    ['no date', glucose('', 90), 'no whole date'],
    ['only a year', glucose('2026', 90), 'no whole date'],
    ['only a month', glucose('2026-03', 90), 'no whole date'],
    ['a day that doesn’t exist', glucose('2026-02-31', 90), 'no whole date'],
    ['an hour that doesn’t exist', glucose('2026-02-03T25:00:00Z', 90), 'no whole date'],
    ['a time without its zone', glucose('2026-02-03T08:00:00', 90), 'no whole date'],
  ];
  it.each(cases)('R4 leaves out %s, and says why', (_, record, reason) => {
    const s = seriesOf([glucose('2026-01-05', 91), record]);
    expect(values(readingsOf(s))).toEqual([91]);
    expect(s.leftOut).toMatchObject([{ record: record.id, reason }]);
  });

  it('R4 leaves out the one heart rate that was entered in error', () => {
    const s = shown('heart-rate');
    expect(s.leftOut).toEqual([
      { record: 'hr-05', reason: 'entered in error', time: '2026-03-17T08:20:00.000Z' },
    ]);
    expect(values(readingsOf(s))).not.toContain(188);
    expect(kinds(s)).toEqual(['line']);
  });

  it('R4 uses a record only once', () => {
    const one = glucose(day, 90);
    expect(seriesOf([one, one]).leftOut).toEqual([
      { record: one.id, reason: 'the same record twice', time: day },
    ]);
  });

  it('R10 leaves out a unit it doesn’t know, and a unit that contradicts its code', () => {
    const s = seriesOf([
      glucose(day, 90, { valueQuantity: quantity(90, 'g/L') }),
      glucose(day, 90, { valueQuantity: { value: 90, unit: 'mg/dL' } }),
      glucose(day, 5, { valueQuantity: quantity(5, 'mmol/L') }),
    ]);
    expect(s.pieces).toEqual([]);
    expect(s.leftOut.map((x) => x.reason)).toEqual([
      'unknown unit',
      'unknown unit',
      'a unit that doesn’t fit',
    ]);
  });

  it('R12 leaves out readings of another person', () => {
    const s = seriesOf([
      glucose('2026-01-01', 90),
      glucose('2026-01-02', 200, { subject: { reference: 'Patient/made-up-10' } }),
    ]);
    expect(values(readingsOf(s))).toEqual([90]);
    expect(s.leftOut.map((x) => x.reason)).toEqual(['filed under another person']);
  });

  it('R12 takes only its own type, by code and system', () => {
    const coded = (system: string, code: string) =>
      glucose(day, 5, { code: { coding: [{ system, code }] } });
    const s = seriesOf([
      coded('http://loinc.org', '2093-3'),
      coded('http://loinc.org', '2345-70'),
      coded('http://example.org', '2345-7'),
    ]);
    expect(s).toMatchObject({ pieces: [], leftOut: [] });
  });
});

describe('ranges', () => {
  const one = (rest: Partial<Observation>) =>
    readingsOf(seriesOf([glucose('2026-01-01', 90, rest)]))[0];

  it('R6 has a range only when the record brings one', () => {
    expect(one({})?.range).toBeUndefined();
    expect(one(range(70, 99))?.range).toEqual({ low: 70, high: 99 });
    expect(one(range(70))?.range).toEqual({ low: 70 });
    expect(one(range(undefined, 99))?.range).toEqual({ high: 99 });
    const with_ = KINDS.filter((k) => readingsOf(shown(k.key)).some((r) => r.range));
    expect(with_.map((k) => k.key)).toEqual(['glucose']);
  });

  it('R6 takes no range that it can’t read or would have to choose', () => {
    const [first] = range(70, 99).referenceRange;
    expect(one({ referenceRange: [] })?.range).toBeUndefined();
    expect(one({ referenceRange: [{}] })?.range).toBeUndefined();
    expect(one(range(70, 99, 'g/L'))?.range).toBeUndefined();
    expect(one(range(99, 70))?.range).toBeUndefined();
    expect(one({ referenceRange: first ? [first, first] : [] })?.range).toBeUndefined();
  });

  it('R7 keeps the range of each reading when it changes in the middle', () => {
    const ranges = readingsOf(shown('glucose')).map((r) => [
      Math.round(r.range?.low ?? 0),
      Math.round(r.range?.high ?? 0),
    ]);
    expect(ranges.slice(0, 3)).toEqual([
      [70, 99],
      [70, 99],
      [70, 99],
    ]);
    expect(ranges.slice(3)).toEqual(Array.from({ length: 5 }, () => [74, 106]));
  });

  const at = (value: number, limit?: Limit, ranged = true): Reading => ({
    time: '2026-01-01',
    values: [value],
    recorded: '',
    final: true,
    record: '',
    ...(ranged && { range: { low: 70, high: 99 } }),
    ...(limit && { limit }),
  });
  it.each([
    [70, undefined, 'inside'],
    [69.9, undefined, 'below'],
    [99, undefined, 'inside'],
    [99.1, undefined, 'above'],
    [70, 'under', 'below'],
    [69, 'at most', 'below'],
    [70, 'at most', 'unknown'],
    [80, 'under', 'unknown'],
    [120, 'under', 'unknown'],
    [99, 'over', 'above'],
    [100, 'at least', 'above'],
    [99, 'at least', 'unknown'],
    [60, 'over', 'unknown'],
  ] as const)('R16 puts %d (%s) at “%s” of a range from 70 to 99', (value, limit, side) =>
    expect(sideOf(at(value, limit))).toBe(side),
  );
  it.each([
    [{ high: 99 }, 99, 'at most', 'inside'],
    [{ high: 99 }, 100, 'under', 'unknown'],
    [{ low: 0, high: 99 }, 40, 'under', 'inside'],
    [{ low: 70 }, 70, 'at least', 'inside'],
    [{ low: 70 }, 60, 'over', 'unknown'],
  ] as const)('R16 knows with a range of %j that %d (%s) is “%s”', (only, value, limit, side) =>
    expect(sideOf({ ...at(value, limit), range: only })).toBe(side),
  );
  it('R16 says nothing about a reading without a range', () => {
    expect(sideOf(at(500, undefined, false))).toBeNull();
  });
});

describe('blood pressure', () => {
  const part = (code: string, value: number) => ({
    code: { coding: [{ system: 'http://loinc.org', code }] },
    valueQuantity: quantity(value, 'mm[Hg]'),
  });
  const pressure = (component: Observation['component']) =>
    seriesOf(
      [
        {
          resourceType: 'Observation',
          id: 'pressure',
          status: 'final',
          subject: { reference: PATIENT },
          effectiveDateTime: '2026-01-01',
          code: { coding: [{ system: 'http://loinc.org', code: '85354-9' }] },
          ...(component && { component }),
        },
      ],
      'blood-pressure',
    );
  const [top, bottom] = [part('8480-6', 128), part('8462-4', 82)];

  it('R8 finds both numbers by their codes, whatever their order', () => {
    for (const s of [pressure([top, bottom]), pressure([bottom, top])])
      expect(readingsOf(s)).toMatchObject([{ values: [128, 82], recorded: '128/82 mm[Hg]' }]);
  });

  it.each([
    ['one number', [top]],
    ['two top numbers', [top, top, bottom]],
    ['no numbers', undefined],
    [
      'a number that is only “under”',
      [top, { ...bottom, valueQuantity: { ...bottom.valueQuantity, comparator: '<' } }],
    ],
  ])('R8 leaves out a record with %s', (_, component) =>
    expect(pressure(component).leftOut).toMatchObject([
      { reason: 'no exact value for both numbers' },
    ]),
  );

  it('R10 leaves out a pressure with a unit it doesn’t know', () =>
    expect(
      pressure([top, { ...bottom, valueQuantity: quantity(11, 'kPa') }]).leftOut,
    ).toMatchObject([{ reason: 'unknown unit' }]));
});

describe('the order', () => {
  it('sorts by time, not by the order of the records', () => {
    const s = seriesOf([glucose('2026-02-01', 92), glucose('2026-01-01T08:00:00Z', 91)]);
    expect(values(readingsOf(s))).toEqual([91, 92]);
  });

  it('R22 keeps both readings when two have the same time', () => {
    const same = ['2026-01-01T08:00:00Z', '2026-01-01T10:00:00+02:00', '2026-01-01T08:00:00Z'];
    const s = seriesOf(same.map((time, i) => glucose(time, 90 + (i % 2))));
    expect(values(readingsOf(s))).toEqual([90, 91, 90]);
    // Nobody knows an order, so there is nothing to join.
    expect(kinds(s)).toEqual(['point']);
    expect(readingsOf(shown('oxygen')).filter((r) => r.time.startsWith('2026-08-11'))).toHaveLength(
      2,
    );
  });
});
