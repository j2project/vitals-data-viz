import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { NOT_SAID } from '../test/not-said';
import { VIEWS, goTo, showTable } from './views';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slider = (page: Page) => page.getByRole('slider', { name: 'Go through the readings' });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const callout = (page: Page) => page.locator('.callout');
const records = (page: Page, where: string) =>
  page
    .locator(`${where} [data-record]`)
    .evaluateAll((all) => all.map((e) => e.getAttribute('data-record')));

test('R1 the start shows the blood pressure, its gap and the way to the other series', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Blood pressure | Vitals and Labs Charts');
  await expect(title(page)).toHaveText('Blood pressure');
  await expect(page.getByText(/^13 readings .*, and none from April 1 to June 1\.$/)).toBeVisible();
  await expect(page.locator('.chart [data-gap]')).toContainText('No readings');
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
  await expect(links).toHaveText(['Blood pressure', 'Heart rate', 'Oxygen', 'Glucose', 'Weight']);
  await links.nth(4).click();
  await expect(title(page)).toHaveText('Body weight');
  await expect(page.locator('main')).toBeFocused();
});

for (const [width, height] of [
  [390, 844],
  [1366, 768],
] as const)
  test(`each chart is on the first screen at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const series of ['blood-pressure', 'heart-rate', 'oxygen', 'glucose', 'weight']) {
      await page.goto(`/#/${series}`);
      await expect(page.locator('[aria-current="page"]')).toHaveAttribute('href', `#/${series}`);
      const floor = await page.locator('.c-floor').boundingBox();
      expect(floor?.y, series).toBeLessThan(height);
    }
  });

for (const { path, lines } of [
  { path: '/', lines: 4 },
  { path: '/#/weight', lines: 1 },
])
  test(`R1 no drawn line enters a gap at ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('.c-line')).toHaveCount(lines);
    const crossing = await page.evaluate(() => {
      const gaps = [...document.querySelectorAll('[data-gap] rect')].map((g) =>
        g.getBoundingClientRect(),
      );
      return [...document.querySelectorAll('.c-line')].filter((line) => {
        const l = line.getBoundingClientRect();
        return gaps.some((g) => l.left < g.right && l.right > g.left);
      }).length;
    });
    expect(crossing).toBe(0);
  });

test('R15 the slider goes from reading to reading with the keyboard, and names each one', async ({
  page,
}) => {
  await page.goto('/');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'December 8, 128 over 79 mmHg');
  await slider(page).focus();
  await page.keyboard.press('Home');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'January 6, 138 over 88 mmHg');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'March 4, 128 over 82 mmHg');
  await expect(callout(page)).toContainText('128/82 mmHg');
  await expect(callout(page)).toContainText('March 4, 2026, 10:20 UTC');
  await expect(callout(page)).toContainText('bp-04');
  await expect(slider(page)).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('13 of 13')).toBeVisible();
});

test('pointing at the chart chooses the nearest reading, also between two of one time', async ({
  page,
}) => {
  await page.goto('/#/oxygen');
  for (const record of ['ox-08', 'ox-09', 'ox-03']) {
    const mark = await page.locator(`.chart [data-record="${record}"]`).boundingBox();
    if (!mark) throw new Error(`${record} isn’t drawn`);
    await page.mouse.move(mark.x + mark.width / 2 + 3, mark.y + mark.height / 2 + 2);
    await expect(callout(page)).toContainText(record);
  }
});

test('R9 the unit changes every value, and the readings stay', async ({ page }) => {
  await page.goto('/#/glucose');
  await goTo(page, 5);
  await expect(callout(page)).toContainText('under 40 mg/dL');
  const before = await records(page, '.chart');
  // A double-click presses the same choice twice and changes nothing more.
  await button(page, 'mmol/L').dblclick();
  await expect(callout(page)).toContainText('under 2.2 mmol/L');
  await expect(callout(page)).toContainText('gl-05');
  await expect(button(page, 'mmol/L')).toBeFocused();
  await expect(button(page, 'mmol/L')).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/#\/glucose\?unit=mmol$/);
  expect(await records(page, '.chart')).toEqual(before);
  await page.goBack();
  await expect(button(page, 'mg/dL')).toHaveAttribute('aria-pressed', 'true');
});

test('R18 the plain view has other words and the same readings', async ({ page }) => {
  await page.goto('/#/blood-pressure');
  await expect(callout(page)).toContainText('128/79 mmHg');
  const before = await records(page, '.chart'),
    size = () =>
      page.locator('.callout__value').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
    dense = await size();
  await button(page, 'Plain').click();
  await expect(callout(page)).toContainText('128 over 79 mmHg');
  await expect(page.locator('.chart')).toContainText('Top number');
  expect(await size()).toBeGreaterThan(dense);
  await expect(page).toHaveURL(/view=plain$/);
  expect(await records(page, '.chart')).toEqual(before);
  // The view stays when somebody opens another series.
  await page.getByRole('link', { name: 'Glucose' }).click();
  await expect(title(page)).toHaveText('Blood sugar (glucose)');
});

test('R13 the table has the readings of the chart, in the same order, with the gaps', async ({
  page,
}) => {
  await page.goto('/#/weight');
  await expect(title(page)).toHaveText('Body weight');
  const drawn = await records(page, '.chart');
  await page.getByRole('tab', { name: 'Chart' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Table' })).toBeFocused();
  expect(await records(page, 'table')).toEqual(drawn);
  await expect(page.getByRole('row')).toHaveText([
    /^Date/,
    /^January 12, 2026.*82\.5 kg.*181\.9 lb/,
    /^March 9, 2026/,
    /^No readings March 10, 2026 to August 2, 2026, 146 days$/,
    /^August 3, 2026/,
    /^No readings August 4, 2026 to December 6, 2026, 125 days$/,
    /^December 7, 2026/,
  ]);
  // The table stays open when somebody goes to another series.
  await page.getByRole('link', { name: 'Heart rate' }).click();
  await expect(page.getByRole('table')).toContainText('hr-04');
  await expect(page.getByRole('table')).not.toContainText('188');
});

test('R21 an address that isn’t known says so and leads back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [address, says, way, leads] of [
    ['constructor', 'a series that isn’t here', 'Show blood pressure', 'Blood pressure'],
    ['<img src=x onerror=alert(1)>', 'a series', 'Show blood pressure', 'Blood pressure'],
    ['glucose?unit=stone', 'a unit that this series', 'Show glucose', 'Glucose'],
    ['weight?view=%E0%A4%A', 'a view that isn’t here', 'Show body weight', 'Body weight'],
  ] as const) {
    await page.goto(`/#/${address}`);
    await expect(title(page)).toHaveText('Nothing at this address');
    await expect(page.getByText(says)).toBeVisible();
    await expect(page.locator('main')).not.toContainText(address);
    await button(page, way).click();
    await expect(title(page)).toHaveText(leads);
    await expect(page.locator('main')).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('R19 no screen explains, judges or advises', async ({ page }) => {
  test.slow();
  for (const view of VIEWS.filter((v) => v.name !== 'About')) {
    // A new page each time: an open table stays open from one series to the next.
    await page.goto('about:blank');
    await page.goto(view.path);
    await title(page).waitFor();
    await view.go?.(page);
    const text = await page.locator('main').innerText();
    expect(text, view.name).not.toMatch(NOT_SAID);
  }
});

test('nothing but the theme is stored', async ({ page }) => {
  await page.goto('/#/glucose');
  await button(page, 'mmol/L').click();
  await button(page, 'Plain').click();
  await goTo(page, 2);
  await showTable(page);
  const kept = await page.evaluate(() => [Object.keys(localStorage), document.cookie]);
  expect(kept).toEqual([['j2pro-theme'], '']);
});
