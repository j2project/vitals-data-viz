/** Where everything goes, in pixels. It takes the list of pieces and adds nothing to it. */
import { dayAfter, moment, monthName, yearOf } from '../dates';
import { gapsOf, outside, readingsOf, sameRange } from '../domain';
import type { Piece, Range, Reading, Series } from '../domain';
import { show, smallestStep } from '../units';
import type { Unit } from '../units';
import { PARTS, rangeWords, valueWords, withUnit } from '../words';
import type { View } from '../words';
import { LINE, around, gapWords, place, widthOf } from './labels';
import type { Box, Label } from './labels';
import { linear, monthAxis, monthStep, valueAxis } from './scale';

/** On a phone the chart is lower, and larger marks would touch each other. */
const SIZES = {
  dense: { text: 13, wide: { mark: 4.5, height: 280 }, phone: { mark: 4.5, height: 232 } },
  plain: { text: 16, wide: { mark: 6.5, height: 300 }, phone: { mark: 5.5, height: 260 } },
} as const;

export interface Mark {
  readonly reading: Reading;
  readonly x: number;
  readonly ys: readonly number[];
  /** A diamond is outside the range on the record. */
  readonly shape: 'circle' | 'diamond';
  /** Open: “under 40”. Half: not final. Dot: both. */
  readonly fill: 'full' | 'open' | 'half' | 'dot';
}

export interface Band {
  readonly range: Range;
  readonly from: string;
  readonly to: string;
}

/** A range holds from its reading to the next one, and never across a gap. A new range makes a step. */
export function bandsOf(pieces: readonly Piece[], unit: Unit): readonly Band[] {
  const stretches: Reading[][] = [[]];
  for (const p of pieces) {
    if (p.kind === 'gap') stretches.push([]);
    else stretches.at(-1)?.push(...(p.kind === 'line' ? p.readings : [p.reading]));
  }
  return stretches.flatMap((stretch) => {
    const bands: Band[] = [];
    stretch.forEach((r, i) => {
      if (!r.range) return;
      const to = (stretch[i + 1] ?? r).time,
        open = bands.at(-1);
      if (open?.to === r.time && sameRange(open.range, r.range, unit))
        bands[bands.length - 1] = { ...open, to };
      else bands.push({ range: r.range, from: r.time, to });
    });
    return bands;
  });
}

/** The axis reaches every value and every range. “Under 40” needs room below 40. */
function axisOf(readings: readonly Reading[], unit: Unit) {
  const step = smallestStep(unit);
  const reach = readings.flatMap(({ values, limit, range }) => {
    const beyond = limit === 'under' || limit === 'at most' ? -step : limit ? step : 0;
    const ends = [range?.low, range?.high].filter((v) => v !== undefined);
    return [...values, ...values.map((v) => v + beyond), ...ends];
  });
  return valueAxis(reach, step);
}

/** Whole numbers stay whole: 84 and not 84.0. */
const axisNumber = ({ steps }: { steps: readonly number[] }, unit: Unit) =>
  steps.every(Number.isInteger) ? String : (v: number) => show(v, unit);

/** Said under the chart, because an axis that starts at 70 makes small changes look large. */
export function axisWords(series: Series): string {
  const readings = readingsOf(series),
    { unit } = series;
  if (readings.length === 0) return '';
  const axis = axisOf(readings, unit),
    say = axisNumber(axis, unit);
  const runs = `The axis runs from ${say(axis.from)} to ${withUnit(say(axis.to), unit, 'dense')}`;
  return axis.from === 0 ? `${runs}.` : `${runs} and doesn’t start at zero.`;
}

const fillOf = (r: Reading): Mark['fill'] => {
  if (r.limit) return r.final ? 'open' : 'dot';
  return r.final ? 'full' : 'half';
};

/** The words that stand beside a mark: a long wording, and a short one for small screens. */
function markWords(r: Reading, unit: Unit): readonly string[] {
  const side = outside(r);
  const say = (where: string | null) =>
    [r.limit && valueWords(r, unit, 'dense'), where, r.final ? null : 'not final']
      .filter(Boolean)
      .join(', ');
  return [say(side && `${side} the range`), say(side)];
}

type Spot = Readonly<{ x: number; y: number }>;
type Joint = readonly [Spot, Spot];

/**
 * From each reading to the next in time. When two have the same time, nobody knows which came first,
 * so both are joined to their neighbors, and never to each other.
 */
function jointsOf(marks: readonly Mark[], part: number): readonly Joint[] {
  const times = [...new Set(marks.map((m) => m.reading.time))].map((time) =>
    marks.filter((m) => m.reading.time === time),
  );
  const spot = (m: Mark): Spot => ({ x: m.x, y: m.ys[part] ?? 0 });
  return times
    .slice(1)
    .flatMap((now, i) =>
      (times[i] ?? []).flatMap((a) => now.map((b): Joint => [spot(a), spot(b)])),
    );
}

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

function monthWords(
  time: ReturnType<typeof monthAxis>,
  x: (n: number) => number,
  view: View,
  text: number,
) {
  const month = x(time.months[1]?.at ?? time.to) - x(time.from),
    full = view === 'plain' && month >= widthOf('September', text) + 6,
    step = monthStep(month, widthOf(full ? 'September' : 'Mar', text) + text * 0.5);
  return time.months
    .filter((m) => (m.year * 12 + m.month) % step === 0)
    .map((m, i) => ({
      x: x(m.at) + month / 2,
      words: step < 12 ? monthName(m.month, !full) : String(m.year),
      year: step < 12 && (i === 0 || m.month < step) ? String(m.year) : null,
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
  const plot: Box = {
    x: left,
    y: text * 2.4,
    w: width - left - r,
    h: height * rem,
  };
  const y = linear(values.from, values.to, plot.y + plot.h, plot.y),
    floor = plot.y + plot.h + r * 2.6;
  const time = monthAxis(first.time, last.time),
    x = linear(time.from, time.to, plot.x + r, plot.x + plot.w),
    at = (t: string) => x(moment(t));

  // Two readings at one time and with one value would hide each other, so they stand side by side.
  const marks: readonly Mark[] = readings.map((reading) => {
    const twins = readings.filter(
      (o) => o.time === reading.time && o.values.join() === reading.values.join(),
    );
    return {
      reading,
      x: at(reading.time) + (twins.indexOf(reading) - (twins.length - 1) / 2) * r * 2.2,
      ys: reading.values.map(y),
      shape: outside(reading) ? 'diamond' : 'circle',
      fill: fillOf(reading),
    };
  });
  const markOf = new Map(marks.map((m) => [m.reading, m]));
  const paths = pieces.flatMap((p) => {
    if (p.kind !== 'line') return [];
    const run = p.readings.map((reading) => markOf.get(reading)).filter((m) => m !== undefined);
    return p.readings[0].values.map((_, part) => ({
      part,
      joints: jointsOf(run, part),
    }));
  });

  const holes = gapsOf(series).map((gap) => {
    const from = at(gap.from),
      to = at(dayAfter(gap.to)),
      // A little air, so the ring around a chosen mark doesn’t touch the gap.
      air = Math.min(r * 2.4, (to - from) * 0.1),
      top = plot.y - text * 0.6;
    const box: Box = { x: from + air, y: top, w: to - from - 2 * air, h: floor - top };
    return { gap, box };
  });
  // One narrow gap turns the words of all of them, so they read the same way.
  const year = yearOf(first.time) !== yearOf(last.time),
    turn = holes.some(({ gap, box }) => gapWords(gap, box, text, { year })?.how === 'turned'),
    gaps = holes.map((g) => ({ ...g, words: gapWords(g.gap, g.box, text, { year, turn }) }));

  const all = bandsOf(pieces, unit);
  const bands = all.map(({ range, from, to }, i) => {
    const air = r * 1.8,
      start = all[i - 1]?.to === from ? at(from) : at(from) - air,
      end = all[i + 1]?.from === to ? at(to) : at(to) + air;
    return {
      range,
      x: start,
      w: end - start,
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
  const put = (options: readonly Label[]) => {
    const found = place(options, taken, room);
    if (found) taken.push(found.box);
    return found;
  };

  const names = (first.values.length === 2 ? PARTS[view] : []).flatMap((name, part) => {
    const w = widthOf(name, text, true),
      side = part === 0 ? -1 : 1;
    const options = paths
      .filter((p) => p.part === part)
      .flatMap((p) => p.joints)
      .flatMap(([spot]) =>
        Array.from({ length: 6 }, (_, k) => ({
          text: name,
          box: { x: spot.x - r, y: spot.y - h / 2 + side * (r + h / 2 + 3 + k * 4), w, h },
        })),
      );
    return put(options) ?? [];
  });

  let unsaid = false;
  const labels = marks.flatMap((m) => {
    const same = marks.filter((o) => o.reading.time === m.reading.time),
      together = same.length > 1 && same.at(-1) === m ? `${same.length} at the same time` : '';
    const words = markWords(m.reading, unit).map((w) => [w, together].filter(Boolean).join(', '));
    if (!words[0]) return [];
    const ys = together ? same.flatMap((o) => o.ys) : m.ys,
      spot = { x: m.x, top: Math.min(...ys), bottom: Math.max(...ys) },
      found = put(around(spot, [...new Set(words)], text, r + text * 0.45));
    if (!found) unsaid = true;
    return found ?? [];
  });

  const ranges = bands.flatMap((b, i) => {
    if (sameRange(bands[i - 1]?.range, b.range, unit)) return [];
    const words = rangeWords(b.range, unit);
    const options = [`Example range ${words}`, `Range ${words}`, words].flatMap((said) =>
      [b.bottom + 3, b.top - h - 3, b.bottom - h - 3].map((top) => ({
        text: said,
        box: { x: b.x + 2, y: top, w: widthOf(said, text), h },
      })),
    );
    return put(options.filter((o) => o.box.w <= b.w)) ?? [];
  });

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
    /** True when a mark had no room for its word. Then the words stand under the chart. */
    unsaid,
  };
}

export type Drawing = NonNullable<ReturnType<typeof layout>>;
