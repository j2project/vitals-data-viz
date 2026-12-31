/** Renders the parts without a browser, so a test can read what is on them. */
import { renderToStaticMarkup } from 'react-dom/server';
import { Chart } from '../src/chart/Chart';
import { Table } from '../src/chart/Table';
import { layout } from '../src/chart/layout';
import type { Series } from '../src/domain';
import type { View } from '../src/words/parts';

const page = (html: string) => new DOMParser().parseFromString(html, 'text/html');

export const chart = (series: Series, view: View = 'dense', selected = 0) =>
  page(
    renderToStaticMarkup(
      <Chart series={series} view={view} selected={selected} onSelect={() => undefined} />,
    ),
  );
export const table = (series: Series, view: View = 'dense') =>
  page(renderToStaticMarkup(<Table series={series} view={view} caption="Test" />));

export function draw(series: Series, view: View = 'dense', width = 1200, rem = 1) {
  const d = layout(series, view, width, rem);
  if (!d) throw new Error('nothing to draw');
  return d;
}
