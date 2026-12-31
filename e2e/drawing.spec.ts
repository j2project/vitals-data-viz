/** What the shared checks can’t see: the real letters and the real colors of the drawing. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ALL, largeText, open } from './charts';
import { goTo, showTable } from './views';

/** Words that run out of the card or their gap, cover each other, or cover a reading or the edge of a range. */
const collisions = (page: Page) =>
  page.evaluate(() => {
    const box = (e: Element) => ({ r: e.getBoundingClientRect(), said: e.textContent, e });
    const hit = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
    const inside = (a: DOMRect, b: DOMRect) =>
      a.left >= b.left - 1 &&
      a.right <= b.right + 1 &&
      a.top >= b.top - 1 &&
      a.bottom <= b.bottom + 1;
    const svg = document.querySelector('.chart svg'),
      card = svg?.closest('.j-card')?.getBoundingClientRect();
    if (!svg || !card) return ['no drawing'];
    const words = [...svg.querySelectorAll('text')].map(box),
      marks = [...svg.querySelectorAll('.c-mark')].map(box),
      // An edge is a line of one pixel, so any part of a word on it counts.
      edges = [...svg.querySelectorAll('.c-band line')].map((e) => e.getBoundingClientRect());
    return [
      ...words.filter((w) => !inside(w.r, card)).map((w) => `“${w.said}” leaves the card`),
      ...words.flatMap((w) => {
        const gap = w.e.closest('[data-gap]')?.querySelector('rect');
        return gap && !inside(w.r, gap.getBoundingClientRect())
          ? [`“${w.said}” leaves its gap`]
          : [];
      }),
      ...words.flatMap((a, i) =>
        words
          .slice(i + 1)
          .flatMap((b) => (hit(a.r, b.r) ? [`“${a.said}” covers “${b.said}”`] : [])),
      ),
      ...words.flatMap((w) =>
        marks.some((m) => hit(w.r, m.r)) ? [`“${w.said}” covers a mark`] : [],
      ),
      ...words
        .filter((w) => w.e.matches('.c-word'))
        .filter((w) =>
          edges.some(
            (e) =>
              w.r.left < e.right &&
              w.r.right > e.left &&
              w.r.top + 3 < e.top &&
              w.r.bottom - 3 > e.top,
          ),
        )
        .map((w) => `“${w.said}” stands on the edge of a range`),
    ];
  });

// Fourteen charts in one test, so it gets more time than the others.
for (const width of [320, 390, 768, 1024, 1440])
  test(`R20 all words in the drawing have their own place at ${width}px`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    for (const address of ALL) {
      await open(page, address);
      expect(await collisions(page), address).toEqual([]);
      expect(await unsaid(page), address).toEqual([]);
    }
  });

/** Everything a person has to know is in the drawing, or in the sentence right under it. */
const unsaid = (page: Page) =>
  page.evaluate(() => {
    const said = (selector: string) =>
      [...document.querySelectorAll(selector)].map((e) => e.textContent).join(' ');
    const under = said('.chart__key'),
      out: string[] = [];
    for (const gap of document.querySelectorAll('.chart [data-gap]'))
      if (!/No (usable )?readings/.test(gap.textContent + under)) out.push('a gap has no words');
    if (document.querySelector('.c-stem'))
      for (const [name, instead] of [
        [/Systolic|Top number/, /upper line/],
        [/Diastolic|Bottom number/, /lower one/],
      ] as const)
        if (!name.test(said('.c-word--name')) && !instead.test(under))
          out.push(`no ${name.source}`);
    if (document.querySelector('.c-band') && !/range/i.test(said('.c-word--range') + under))
      out.push('the band has no words');
    return out;
  });

/** What sticks out of the page to the right, and whether the page scrolls sideways. */
const tooWide = (page: Page) =>
  page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.documentElement;
    return [
      ...[...document.querySelectorAll('main *')]
        .filter((e) => e.getBoundingClientRect().right > clientWidth + 1)
        .map((e) => `${e.tagName} “${e.textContent.trim().slice(0, 30)}”`),
      ...(scrollWidth > clientWidth ? [`sideways by ${scrollWidth - clientWidth} px`] : []),
    ];
  });

for (const width of [320, 390, 1280])
  test(`R20 with letters twice as large, nothing is covered, cut off or left unsaid at ${width}px`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    await largeText(page);
    for (const address of ALL) {
      await open(page, address);
      const { rem, letters } = await page.evaluate(() => ({
        rem: getComputedStyle(document.documentElement).fontSize,
        letters: getComputedStyle(document.querySelector('.c-step') ?? document.body).fontSize,
      }));
      // If the setting didn’t arrive, the test would prove nothing.
      expect([rem, letters]).toEqual(['32px', address.includes('plain') ? '32px' : '26px']);
      expect(await collisions(page), address).toEqual([]);
      expect(await unsaid(page), address).toEqual([]);
      expect(await tooWide(page), address).toEqual([]);
      await showTable(page);
      expect(await tooWide(page), `table of ${address}`).toEqual([]);
      await page.goto('about:blank');
    }
  });

/** The color of each word and shape in the chart, and the places where it is drawn. */
const inks = (page: Page) =>
  page.evaluate(() => {
    const over = (r: DOMRect) =>
      Array.from({ length: 60 }, (_, i) => ({
        x: r.left + (r.width * ((i % 12) + 0.5)) / 12,
        y: r.top + (r.height * (Math.floor(i / 12) + 0.5)) / 5,
      }));
    const along = (e: SVGGeometryElement) => {
      const m = e.getScreenCTM(),
        long = e.getTotalLength();
      return Array.from({ length: 40 }, (_, i) => {
        const p = e.getPointAtLength((long * (i + 0.5)) / 40);
        return { x: p.x + (m?.e ?? 0), y: p.y + (m?.f ?? 0) };
      });
    };
    const all = (selector: string) => [...document.querySelectorAll(`.chart ${selector}`)];
    const words = (selector: string, color: 'fill' | 'color') =>
      all(selector).map((e) => ({
        name: `“${e.textContent}”`,
        color: getComputedStyle(e)[color],
        needs: 4.5,
        places: over(e.getBoundingClientRect()),
      }));
    const shapes = (selector: string, color: 'fill' | 'stroke') =>
      all(selector)
        .filter((e) => e instanceof SVGGeometryElement)
        .map((e) => ({
          name: selector,
          color: getComputedStyle(e)[color],
          needs: 3,
          places: along(e),
        }));
    return [
      ...words('svg text', 'fill'),
      ...words('.callout p', 'color'),
      ...words('.callout span', 'color'),
      ...words('.chart__slider label', 'color'),
      ...words('.chart__slider span', 'color'),
      ...shapes('.c-line', 'stroke'),
      ...shapes('.c-stem', 'stroke'),
      ...shapes('.c-mark', 'stroke'),
      ...shapes('.c-half', 'fill'),
      ...shapes('.c-floor', 'stroke'),
      ...shapes('.c-band line', 'stroke'),
      ...shapes('.c-guide', 'stroke'),
      ...shapes('.c-chosen', 'stroke'),
    ];
  });

/**
 * Takes the words and shapes away, photographs what is really behind them, and compares each color with those pixels.
 * The worst pixel counts.
 */
async function tooPale(page: Page) {
  const things = await inks(page);
  await page.addStyleTag({
    content:
      '.chart text, .callout, .chart__slider, .c-reading, .c-line, .c-stem, .c-floor, .c-band line, .c-guide, .c-chosen { visibility: hidden !important }',
  });
  const picture = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ things, picture }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${picture}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ink = canvas.getContext('2d', { willReadFrequently: true });
      if (!ink) return { measured: 0, pale: ['no canvas'] };
      ink.drawImage(image, 0, 0);
      const light = (x: number, y: number) => {
        const [r = 0, g = 0, b = 0] = [...ink.getImageData(x, y, 1, 1).data].map((c) => {
          const s = c / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      let measured = 0;
      const pale: string[] = [];
      for (const t of things) {
        let worst = Infinity;
        for (const place of t.places) {
          const x = Math.round(place.x),
            y = Math.round(place.y);
          if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue;
          const behind = light(x, y);
          // Painted over the real pixel, so a see-through color counts as what people see.
          ink.fillStyle = t.color;
          ink.fillRect(x, y, 1, 1);
          const front = light(x, y);
          ink.drawImage(image, x, y, 1, 1, x, y, 1, 1);
          const contrast = (Math.max(behind, front) + 0.05) / (Math.min(behind, front) + 0.05);
          worst = Math.min(worst, contrast);
        }
        if (worst === Infinity) pale.push(`${t.name} was outside the picture`);
        else measured++;
        if (worst < t.needs) pale.push(`${t.name} in ${t.color} has ${worst.toFixed(2)} to 1`);
      }
      return { measured, pale };
    },
    { things, picture },
  );
}

for (const look of ['light', 'dark', 'high contrast'] as const)
  test(`R17 lines, marks and words stand out from what is behind them, ${look}`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1100, height: 1000 });
    // White on black in the system, light in the app: a color that ignores the system is lost.
    if (look === 'high contrast')
      await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await page.addInitScript(
      (theme) => localStorage.setItem('j2pro-theme', theme),
      look === 'dark' ? 'dark' : 'light',
    );
    for (const address of ['blood-pressure', 'glucose?view=plain', 'weight']) {
      await open(page, address);
      // A new page each time, without the style that took the last drawing away.
      await page.reload();
      await open(page, address);
      if (address.startsWith('glucose')) await goTo(page, 5);
      await page.evaluate(() => window.scrollTo(0, 0));
      const { measured, pale } = await tooPale(page);
      expect(pale, address).toEqual([]);
      expect(measured, address).toBeGreaterThan(20);
    }
  });
