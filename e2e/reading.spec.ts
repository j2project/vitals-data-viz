/**
 * Reads the finished page the way a person does: each mark against the numbers and months printed on the page,
 * its filling as it looks, and the words in the table and above the chart. What should be there comes straight
 * from the records. None of the app’s own rules are asked, so a mistake in them can’t hide here.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { RECORDS } from '../src/records';
import type { Quantity } from '../src/records';
import { ALL, open } from './charts';
import { goTo, showTable } from './views';

// The filling is read from a picture, and a small mark needs enough pixels.
test.use({ deviceScaleFactor: 2 });

const PREFIX = {
  'blood-pressure': 'bp',
  'heart-rate': 'hr',
  oxygen: 'ox',
  glucose: 'gl',
  weight: 'wt',
} as const;
const MONTHS =
  'January February March April May June July August September October November December';

/** What stands out, written by hand from the records. Everything else is a solid mark without a word. */
const SPECIAL: Readonly<Record<string, { fill?: 'open' | 'half'; says: readonly string[] }>> = {
  'gl-02': { says: ['above the range on the record'] },
  'gl-05': { fill: 'open', says: ['below the range on the record'] },
  'gl-07': { says: ['above the range on the record'] },
  'gl-08': { fill: 'half', says: ['not final'] },
};
/** Entered in error. */
const NOT_SHOWN = ['hr-05'];

const inUnit = (q: Quantity | undefined, wanted: string) => {
  const value = q?.value ?? NaN;
  if (wanted === 'mmol' && q?.code === 'mg/dL') return value / 18.0156;
  if (wanted === 'mg' && q?.code === 'mmol/L') return value * 18.0156;
  if (wanted === 'lb' && q?.code === 'kg') return value / 0.45359237;
  if (wanted === 'kg' && q?.code === '[lb_av]') return value * 0.45359237;
  return value;
};

/** The records of one chart, in the order of time. */
function onRecord(address: string) {
  const [name = '', search] = address.split('?');
  const prefix = PREFIX[name as keyof typeof PREFIX],
    asked = new URLSearchParams(search).get('unit');
  const unit = asked ?? (prefix === 'gl' ? 'mg' : 'kg');
  return RECORDS.filter((o) => o.id?.startsWith(prefix) && !NOT_SHOWN.includes(o.id)).map((o) => ({
    record: o.id ?? '',
    time: o.effectiveDateTime ?? '',
    values: (o.component ?? [o]).map((part) => inUnit(part.valueQuantity, unit)),
    ...{ fill: 'solid', says: [], ...SPECIAL[o.id ?? ''] },
  }));
}

/** The middle of each printed word, mark and edge, in pixels of the page. */
const printed = (page: Page) =>
  page.evaluate(() => {
    const all = (selector: string) =>
      [...document.querySelectorAll(`.chart ${selector}`)].map((e) => {
        const { x, y, width, height } = e.getBoundingClientRect();
        return { said: e.textContent, x: x + width / 2, y: y + height / 2, width, height };
      });
    return {
      numbers: all('.c-step'),
      months: all('.c-month').filter((m) => /^[A-Z]/.test(m.said)),
      marks: [...document.querySelectorAll('.chart .c-reading')].map((e) =>
        e.getAttribute('data-record'),
      ),
      spots: all('.c-mark'),
      gaps: all('[data-gap] rect'),
      bands: all('.c-band rect'),
    };
  });
type Printed = Awaited<ReturnType<typeof printed>>;

/** A ruler from two or more printed words: the place of a mark becomes a number. */
function ruler(at: readonly { place: number; means: number }[]) {
  return (place: number) => {
    const next = at.findIndex((p, i) => i > 0 && p.place >= place),
      i = next > 0 ? next : at.length - 1,
      [a, b] = [at[i - 1], at[i]];
    if (!a || !b) throw new Error('an axis needs two printed words');
    return a.means + ((place - a.place) / (b.place - a.place)) * (b.means - a.means);
  };
}

function rulers({ numbers, months }: Printed) {
  const value = ruler(
    numbers.map((n) => ({ place: n.y, means: Number(n.said) })).sort((a, b) => a.place - b.place),
  );
  const names = MONTHS.split(' ').map((m) => m.slice(0, 3));
  // A name stands in the middle of its month.
  const day = ruler(
    months.map((m) => {
      const month = names.indexOf(m.said.slice(0, 3));
      return { place: m.x, means: (Date.UTC(2026, month, 1) + Date.UTC(2026, month + 1, 1)) / 2 };
    }),
  );
  const [first, second] = numbers,
    onePixel = Math.abs(
      (Number(second?.said) - Number(first?.said)) / ((second?.y ?? 0) - (first?.y ?? 0)),
    );
  return { value, day, onePixel };
}
const DAY = 86_400_000;

/** Solid, open or half-filled, from the pixels left and right of the middle of each mark. */
async function fillings(page: Page, spots: Printed['spots']) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const picture = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ spots, picture }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${picture}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ink = canvas.getContext('2d', { willReadFrequently: true }),
        card = document.querySelector('.j-card')?.getBoundingClientRect();
      if (!ink || !card) return [];
      ink.drawImage(image, 0, 0);
      const pixel = (x: number, y: number) => [
        ...ink.getImageData(Math.round(x * 2), Math.round(y * 2), 1, 1).data,
      ];
      const paper = pixel(card.x + card.width / 2, card.y + 6);
      const inked = (x: number, y: number) =>
        Math.hypot(...pixel(x, y).map((c, i) => c - (paper[i] ?? 0))) > 60;
      return spots.map((s) => {
        const [left, right] = [-1, 1].map((side) => inked(s.x + side * s.width * 0.22, s.y));
        if (left && right) return 'solid';
        if (left) return 'the wrong half';
        return right ? 'half' : 'open';
      });
    },
    { spots, picture },
  );
}

for (const width of [1280, 390])
  test(`R11 each mark stands at its value and its day, read from the printed axes at ${width}px`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    for (const address of ALL) {
      await open(page, address);
      const seen = await printed(page),
        expected = onRecord(address),
        { value, day, onePixel } = rulers(seen);
      expect(seen.marks, address).toEqual(expected.map((r) => r.record));
      const should = expected.flatMap((r) => r.values.map((v) => ({ ...r, value: v })));
      expect(seen.spots, address).toHaveLength(should.length);
      seen.spots.forEach((spot, i) => {
        const r = should[i],
          name = `${r?.record ?? ''} in ${address}`;
        expect(Math.abs(value(spot.y) - (r?.value ?? NaN)), name).toBeLessThan(2 * onePixel);
        // The months aren’t equally long, so the printed names can be two days off.
        const days = Math.abs(day(spot.x) - Date.parse(r?.time ?? '')) / DAY;
        expect(days, name).toBeLessThan(width === 390 ? 5 : 3);
      });
    }
  });

test('R1 and R7 gaps and ranges stand at their days and values, read from the printed axes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const near = (a: number, b: string, name: string) =>
    expect(Math.abs(a - Date.parse(b)) / DAY, name).toBeLessThan(6);
  for (const [address, gaps] of [
    ['blood-pressure', [['2026-04-01', '2026-06-02']]],
    [
      'weight',
      [
        ['2026-03-10', '2026-08-03'],
        ['2026-08-04', '2026-12-07'],
      ],
    ],
  ] as const) {
    await open(page, address);
    const seen = await printed(page),
      { day } = rulers(seen);
    expect(seen.gaps, address).toHaveLength(gaps.length);
    gaps.forEach(([from, to], i) => {
      const { x = 0, width = 0 } = seen.gaps[i] ?? {};
      near(day(x - width / 2), from, `start of a gap in ${address}`);
      near(day(x + width / 2), to, `end of a gap in ${address}`);
    });
  }
  await open(page, 'glucose');
  const seen = await printed(page),
    { value, day, onePixel } = rulers(seen);
  expect(seen.bands).toHaveLength(2);
  for (const [i, [low, high, from, to]] of [
    [70, 99, '2026-01-13', '2026-07-14'] as const,
    [74, 106, '2026-07-14', '2026-12-22'] as const,
  ].entries()) {
    const { x = 0, y = 0, width = 0, height = 0 } = seen.bands[i] ?? {};
    expect(Math.abs(value(y + height / 2) - low)).toBeLessThan(2 * onePixel);
    expect(Math.abs(value(y - height / 2) - high)).toBeLessThan(2 * onePixel);
    near(day(x - width / 2), from, 'start of a range');
    near(day(x + width / 2), to, 'end of a range');
  }
});

for (const theme of ['light', 'dark'] as const)
  test(`R3 and R5 marks look solid, open or half-filled, as the record says, ${theme}`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 1100 });
    await page.addInitScript((t) => localStorage.setItem('j2pro-theme', t), theme);
    for (const address of ALL) {
      await open(page, address);
      const { spots } = await printed(page);
      expect(await fillings(page, spots), address).toEqual(
        onRecord(address).flatMap((r) => r.values.map(() => r.fill)),
      );
    }
  });

const dateOf = (time: string) => {
  const [year, month, date] = time.slice(0, 10).split('-').map(Number);
  return `${MONTHS.split(' ')[(month ?? 0) - 1] ?? ''} ${date ?? ''}, ${year ?? ''}`;
};
/** “under 40” or “138/88” or “138 over 88”, as the numbers in it. */
const numbersIn = (said: string) => (said.match(/\d+(\.\d+)?/g) ?? []).map(Number);

test('R13 and R16 each row of the table has the date, the value and the flags of its record', async ({
  page,
}) => {
  test.slow();
  for (const address of ALL) {
    await page.goto('about:blank');
    await open(page, address);
    await showTable(page);
    const rows = await page.locator('table tr[data-record]').evaluateAll((all) =>
      all.map((tr) => ({
        record: tr.getAttribute('data-record'),
        date: tr.querySelector('th')?.textContent ?? '',
        value: tr.querySelector('td strong')?.textContent ?? '',
        flags: [...tr.querySelectorAll('td:nth-of-type(1) small')].map((e) => e.textContent),
      })),
    );
    const expected = onRecord(address);
    expect(
      rows.map(({ record, flags }) => [record, flags]),
      address,
    ).toEqual(expected.map(({ record, says }) => [record, says]));
    rows.forEach((row, i) => {
      const r = expected[i];
      expect(row.date, address).toContain(dateOf(r?.time ?? ''));
      expect(row.date, address).toContain(` ${r?.time.slice(11, 16) ?? ''} UTC`);
      expect(row.value.startsWith('under '), address).toBe(r?.fill === 'open');
      const said = numbersIn(row.value);
      expect(said, address).toHaveLength(r?.values.length ?? 0);
      r?.values.forEach((v, k) =>
        expect(Math.abs((said[k] ?? NaN) - v), address).toBeLessThan(0.51),
      );
    });
  }
});

test('R15 and R16 the words above the chart have the date, the value and the flags of each reading', async ({
  page,
}) => {
  test.slow();
  for (const address of ALL) {
    await open(page, address);
    for (const [i, r] of onRecord(address).entries()) {
      await goTo(page, i + 1);
      const callout = page.locator('.callout');
      await expect(callout, address).toContainText(r.record);
      await expect(callout, address).toContainText(dateOf(r.time));
      const said = numbersIn(await callout.locator('.callout__value').innerText());
      r.values.forEach((v, k) =>
        expect(Math.abs((said[k] ?? NaN) - v), address).toBeLessThan(0.51),
      );
      const flags = callout.locator('.callout__flags');
      // One line stays free when another reading of the series needs it.
      const words = (await flags.count()) > 0 ? (await flags.innerText()).trim() : '';
      expect(words, `${r.record} in ${address}`).toBe(r.says.join(', '));
    }
  }
});
