import type { Page } from '@playwright/test';

const SERIES = [
  'blood-pressure',
  'heart-rate',
  'oxygen',
  'glucose',
  'glucose?unit=mmol',
  'weight',
  'weight?unit=lb',
];
/** The address of every chart there is: each series, in each unit and both views. */
export const ALL = SERIES.flatMap((s) => [s, `${s}${s.includes('?') ? '&' : '?'}view=plain`]);

/** The page changes, then the chart measures its place and draws in that size. */
export async function open(page: Page, address: string) {
  await page.goto(`/#/${address}`);
  await page.waitForFunction((address) => {
    const box = document.querySelector('.chart'),
      drawn = Number(box?.querySelector('svg')?.getAttribute('width')),
      here = document.querySelector('[aria-current="page"]')?.getAttribute('href') ?? '-';
    const view = address.includes('plain') ? 'plain' : 'dense';
    return (
      `#/${address}`.startsWith(here.split('?')[0] ?? '-') &&
      box?.matches(`[data-view=${view}]`) &&
      drawn === box.clientWidth
    );
  }, address);
  // The page moves a little when its fonts arrive. A place read before that would be wrong a moment later.
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** The browser’s own setting for larger text, the way a person changes it. Rules for narrow screens follow it too. */
export async function largeText(page: Page) {
  const browser = await page.context().newCDPSession(page);
  await browser.send('Page.enable');
  await browser.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
}
