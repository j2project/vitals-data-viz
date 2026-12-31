/** Where everything goes, in pixels. It takes the list of pieces and adds nothing to it. */
import { dayAfter, moment, yearOf } from '../dates';
import { gapsOf, groupsIn, readingsOf, sameRange, sideOf } from '../domain';
import type { Group, Line, Reading, Series } from '../domain';
import { noRoomWords } from '../words/drawing';
import type { Look } from '../words/drawing';
import { PARTS, TOGETHER, markWords, rangeLabels } from '../words/parts';
import type { View } from '../words/parts';
import { axisNumber, axisOf, monthWords } from './axis';
import { bandsOf } from './bands';
import { LINE, around, gapWords, place, widthOf } from './labels';
import type { Box, Label } from './labels';
import { linear, monthAxis } from './scale';

/** On a phone the chart is lower, and larger marks would touch each other. */
const SIZES = {
  dense: { text: 13, wide: { mark: 4.5, height: 280 }, phone: { mark: 4.5, height: 232 } },
  plain: { text: 16, wide: { mark: 6.5, height: 300 }, phone: { mark: 5.5, height: 260 } },
} as const;

export interface Mark extends Look {
  readonly reading: Reading;
  readonly x: number;
  readonly ys: readonly number[];
}

const namesRange = ({ text }: Label) => /range/i.test(text);

const fillOf = (r: Reading): Mark['fill'] => {
  if (r.limit) return r.final ? 'open' : 'dot';
  return r.final ? 'full' : 'half';
};

type Spot = Readonly<{ x: number; y: number }>;
type Joint = readonly [Spot, Spot];

/**
 * From each reading to the next in time. Only this function joins readings, and it takes a line piece.
 * A plain list of readings, which can have a gap in it, doesn’t fit here, and the type check says so.
 * Of a group nobody knows which came first, so all of it is joined to its neighbors, and never to each other.
 */
export const jointsOf = (
  { groups }: Line,
  spot: (g: Group, r: Reading) => Spot,
): readonly Joint[] =>
  groups.flatMap((before, i) =>
    groups
      .slice(i + 1, i + 2)
      .flatMap((now) =>
        before.readings.flatMap((a) =>
          now.readings.map((b): Joint => [spot(before, a), spot(now, b)]),
        ),
      ),
  );

/** Small boxes along a line, so no word is written across it. */
function along([a, b]: Joint): readonly Box[] {
  const parts = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6)),
    [dx, dy] = [(b.x - a.x) / parts, (b.y - a.y) / parts];
  return Array.from({ length: parts }, (_, k) => ({
    x: a.x + dx * k - 2,
    y: Math.min(a.y + dy * k, a.y + dy * (k + 1)) - 2,
    w: dx + 4,
    h: Math.abs(dy) + 4,
  }));
}

export function layout(series: Series, view: View, width: number, rem = 1) {
  const { pieces, unit } = series,
    readings = readingsOf(series),
    [first, last] = [readings[0], readings.at(-1)];
  if (!first || !last) return null;

  const size = SIZES[view],
    text = size.text * rem,
    { mark, height } = size[width < 560 ? 'phone' : 'wide'],
    r = mark * rem,
    h = text * LINE;
  const values = axisOf(readings, unit),
    numbers = values.steps.map(axisNumber(values, unit)),
    left = Math.max(...numbers.map((n) => widthOf(n, text))) + text * 0.9;
  const plot: Box = { x: left, y: text * 2.4, w: width - left - r, h: height * rem };
  const y = linear(values.from, values.to, plot.y + plot.h, plot.y),
    floor = plot.y + plot.h + r * 2.6;
  const time = monthAxis(first.time, last.time),
    x = linear(time.from, time.to, plot.x + r, plot.x + plot.w),
    at = (t: string) => x(moment(t));

  // Two readings of one group and with one value would hide each other, so they stand side by side.
  const markOf = (group: Group, reading: Reading): Mark => {
    const twins = group.readings.filter((o) => o.values.join() === reading.values.join()),
      side = sideOf(reading);
    return {
      reading,
      group,
      x: at(group.time) + (twins.indexOf(reading) - (twins.length - 1) / 2) * r * 2.2,
      ys: reading.values.map(y),
      shape: side === 'above' || side === 'below' ? 'diamond' : 'circle',
      fill: fillOf(reading),
    };
  };
  const marks: readonly Mark[] = pieces
    .flatMap(groupsIn)
    .flatMap((g) => g.readings.map((reading) => markOf(g, reading)));
  const paths = pieces.flatMap((p) => {
    if (p.kind !== 'line') return [];
    return first.values.map((_, part) => ({
      part,
      joints: jointsOf(p, (g, reading) => {
        const m = markOf(g, reading);
        return { x: m.x, y: m.ys[part] ?? 0 };
      }),
    }));
  });

  const holes = gapsOf(series).map((gap) => {
    const from = at(gap.from),
      to = at(dayAfter(gap.to)),
      // Air for the marks beside it and the ring around a chosen one. A narrow gap has room for the marks only.
      air = Math.min(r * 2.4, Math.max(r, (to - from) * 0.1), (to - from) * 0.35),
      top = plot.y - text * 0.6;
    const box: Box = { x: from + air, y: top, w: to - from - 2 * air, h: floor - top };
    return { gap, box };
  });
  // One narrow gap turns the words of all of them, so they read the same way.
  const year = yearOf(first.time) !== yearOf(last.time),
    turn = holes.some(({ gap, box }) => gapWords(gap, box, text, { year })?.how === 'turned'),
    gaps = holes.map((g) => ({ ...g, words: gapWords(g.gap, g.box, text, { year, turn }) }));

  const bare = marks.filter((m) => !m.reading.range).map((m) => m.x);
  const bands = bandsOf(pieces, unit).map(({ range, from, to }, i, all) => {
    const [a, b, air] = [at(from), at(to), r * 1.8],
      [before, after] = [all[i - 1], all[i + 1]];
    const step = {
      start: before?.to === from && before.from !== from,
      end: after?.from === to && from !== to,
    };
    // A small overhang, but never as far as a reading that has no range.
    const start = Math.max(a - air, ...bare.filter((o) => o < a).map((o) => (o + a) / 2)),
      end = Math.min(b + air, ...bare.filter((o) => o > b).map((o) => (o + b) / 2)),
      x = step.start ? a : start;
    return {
      range,
      x,
      w: (step.end ? b : end) - x,
      top: y(range.high ?? values.to),
      bottom: y(range.low ?? values.from),
      edges: [range.high, range.low].filter((v) => v !== undefined).map(y),
    };
  });

  /* Words go where they cover nothing: not a gap, a mark, a line, an edge, or each other. */
  const taken: Box[] = [
    { x: 0, y: 0, w: widthOf(unit, text), h },
    ...gaps.map((g) => g.box),
    ...bands.flatMap((b) => b.edges.map((edge) => ({ x: b.x, y: edge - 1, w: b.w, h: 2 }))),
    ...marks.flatMap((m) => m.ys.map((my) => ({ x: m.x - r, y: my - r, w: 2 * r, h: 2 * r }))),
    ...paths.flatMap((p) => p.joints.flatMap(along)),
  ];
  // Up to the top of the drawing, where only the unit is in the way.
  const room: Box = { x: plot.x, y: 0, w: width - plot.x, h: floor };
  const put = (options: readonly Label[]): readonly Label[] => {
    const found = place(options, taken, room);
    if (!found) return [];
    taken.push(found.box);
    return [found];
  };

  const parts = first.values.length === 2 ? PARTS[view] : [];
  const names = parts.flatMap((name, part) => {
    const w = widthOf(name, text, true),
      side = part === 0 ? -1 : 1;
    return put(
      marks.flatMap((m) =>
        Array.from({ length: 6 }, (_, k) => {
          const middle = (m.ys[part] ?? 0) + side * (r + h / 2 + 3 + k * 4);
          return { text: name, box: { x: m.x - r, y: middle - h / 2, w, h } };
        }),
      ),
    );
  });

  // “Under 40” breaks a line only when there is a reading beside it. Beside a gap, the gap is the reason.
  const breaks = (m: Mark) => {
    const i = pieces.findIndex((p) => groupsIn(p).includes(m.group));
    return [pieces[i - 1], pieces[i + 1]].some((p) => p && p.kind !== 'gap');
  };
  const silent: Mark[] = [];
  const labels = marks.flatMap((m) => {
    const group = marks.filter((o) => o.group === m.group),
      speaks = group.length > 1 && group.at(-1) === m;
    const words = markWords(m.reading, series, {
      breaks: m.reading.limit !== undefined && breaks(m),
      together: speaks ? `${group.length} ${TOGETHER[m.group.by]}` : '',
    });
    if (!words[0]) return [];
    const ys = speaks ? group.flatMap((o) => o.ys) : m.ys,
      spot = { x: m.x, top: Math.min(...ys), bottom: Math.max(...ys) },
      found = put(around(spot, words, text, r + text * 0.45));
    if (found.length === 0) silent.push(m);
    return found;
  });

  // One label for each range, at the first of its bands that has room.
  const runs: (typeof bands)[] = [];
  for (const b of bands) {
    const run = runs.at(-1);
    if (run && sameRange(run[0]?.range, b.range, unit)) run.push(b);
    else runs.push([b]);
  }
  const ranges = runs.flatMap((run) =>
    put(
      run.flatMap((b) =>
        rangeLabels(b.range, series)
          .map((said) => ({ said, w: widthOf(said, text) }))
          .filter(({ w }) => w <= b.w)
          .flatMap(({ said, w }) =>
            [b.bottom + 3, b.top - h - 3, b.bottom - h - 3].map((top) => ({
              text: said,
              box: { x: b.x + 2, y: top, w, h },
            })),
          ),
      ),
    ),
  );

  return {
    width,
    height: floor + h * 2 + text * 0.6,
    text,
    r,
    plot,
    floor,
    steps: values.steps.map((v, i) => ({ y: y(v), words: numbers[i] ?? '' })),
    months: monthWords(time, x, view, text),
    marks,
    gaps,
    paths,
    bands,
    ranges,
    names,
    labels,
    /** Said under the chart, because it has no room in it. Empty when everything has its place. */
    unsaid: noRoomWords(series, view, {
      gaps: gaps.filter((g) => !g.words).map((g) => g.gap),
      names: names.length < parts.length,
      // “70 to 99” alone doesn’t say what the band is.
      ranges: ranges.length < runs.length || (runs.length > 0 && !ranges.some(namesRange)),
      marks: silent,
    }),
  };
}

export type Drawing = NonNullable<ReturnType<typeof layout>>;
