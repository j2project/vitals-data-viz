import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { VIEWS } from './views';

const WIDTHS = [320, 390, 768, 1024, 1440];

async function open(
  page: Page,
  view: (typeof VIEWS)[number],
  width: number,
  theme: 'light' | 'dark',
) {
  await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
  await page.addInitScript((t) => localStorage.setItem('j2pro-theme', t), theme);
  await page.goto(view.path);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await view.go?.(page);
}

for (const view of VIEWS) {
  test.describe(view.name, () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const width of [390, 1440]) {
        test(`has no detectable WCAG 2.2 AA problems, ${theme}, ${width}px`, async ({ page }) => {
          const errors: string[] = [];
          page.on('pageerror', (e) => errors.push(e.message));
          page.on('console', (m) => {
            if (m.type() === 'error') errors.push(m.text());
          });
          await open(page, view, width, theme);
          const { violations } = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
            .analyze();
          expect(
            violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
          ).toEqual([]);
          expect(errors).toEqual([]);
        });
      }
    }

    test('fits every width without sideways scroll, with full-size targets', async ({ page }) => {
      await open(page, view, 1440, 'light');
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        // Some layouts change in script as well as in CSS. Two frames let both settle.
        await page.evaluate(
          () =>
            new Promise((ok) =>
              requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 60))),
            ),
        );
        const problems = await page.evaluate(() => {
          const out: string[] = [];
          const root = document.documentElement;
          if (root.scrollWidth > root.clientWidth)
            out.push(`page scrolls sideways by ${root.scrollWidth - root.clientWidth}px`);
          const say = (el: Element) =>
            `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 40)}"`;
          for (const el of document.querySelectorAll(
            'button, a[href], summary, select, input[type="text"], input:not([type]), textarea, .j-choice',
          )) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || el.classList.contains('skip')) continue;
            const min = el.matches('.j-source')
              ? 24
              : el.matches('.j-badge')
                ? 32
                : el.matches('p a, li a') && getComputedStyle(el).display === 'inline'
                  ? 0
                  : 44;
            if (min && (r.height < min - 0.5 || r.width < 24))
              out.push(`${say(el)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
            if (r.right > root.clientWidth + 1 && !el.closest('.j-tabs, [data-scrolls]'))
              out.push(`${say(el)} runs off the page`);
          }
          for (const el of document.querySelectorAll('button, .j-badge, h1, h2, h3')) {
            if (
              el.scrollWidth > el.clientWidth + 2 &&
              el.getBoundingClientRect().width > 1 &&
              !el.closest('.vh')
            )
              out.push(`${say(el)} is clipped`);
          }
          return out;
        });
        expect(problems, `at ${width}px`).toEqual([]);
      }
    });

    test('explains every button', async ({ page }) => {
      await open(page, view, 1440, 'light');
      const silent = await page.evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((b) => {
            if (b.getBoundingClientRect().width === 0 || b.matches('.j-source, [role="tab"]'))
              return false;
            const id = b.getAttribute('aria-describedby');
            return !id || !document.getElementById(id)?.textContent;
          })
          .map((b) => b.textContent),
      );
      expect(silent).toEqual([]);
    });
  });
}
