/** Words inside the drawing: which wording fits, and where it covers nothing. */
import type { Gap } from '../domain';
import { NO_READINGS, gapDates, gapLength } from '../words';

/** Left, top, width, height. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface Label {
  readonly text: string;
  readonly box: Box;
}

export const LINE = 1.35;
/** An estimate on the wide side, so a chart can be laid out without a screen. A browser test checks the real letters. */
export const widthOf = (text: string, size: number, bold = false) =>
  text.length * size * (bold ? 0.6 : 0.56);

const hits = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const within = (a: Box, b: Box) =>
  a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** The first place that is free. Null when there is none: no words are better than words on top of a reading. */
export const place = (options: readonly Label[], taken: readonly Box[], room: Box): Label | null =>
  options.find(({ box }) => within(box, room) && !taken.some((t) => hits(box, t))) ?? null;

/** Centered above a mark or below it, in the long wording or the short one. Only then beside it or off center. */
export function around(
  at: { x: number; top: number; bottom: number },
  wordings: readonly string[],
  size: number,
  distance: number,
): readonly Label[] {
  const h = size * LINE,
    middle = (at.top + at.bottom - h) / 2,
    above = at.top - distance - h,
    below = at.bottom + distance;
  const boxes = (spots: (w: number) => readonly (readonly [number, number])[]) =>
    wordings.flatMap((text) => {
      const w = widthOf(text, size);
      return spots(w).map(([x, y]) => ({ text, box: { x, y, w, h } }));
    });
  return [
    ...boxes((w) => [
      [at.x - w / 2, above],
      [at.x - w / 2, below],
    ]),
    ...boxes((w) => [
      [at.x + distance, middle],
      [at.x - distance - w, middle],
      [at.x - w * 0.9, above],
      [at.x - w * 0.1, above],
      [at.x - w * 0.9, below],
      [at.x - w * 0.1, below],
    ]),
  ];
}
export interface GapWords {
  readonly lines: readonly string[];
  /** Turned words read from bottom to top, for a gap that is narrower than they are. */
  readonly how: 'wide' | 'stacked' | 'turned';
}

/** “No readings” is always the same, so its real width is known: a little under six times the size of its letters. */
const NO_READINGS_WIDTH = 5.95;

/** The words belong inside the gap, on a phone too. Null when not even one turned line fits. */
export function gapWords(
  g: Gap,
  box: Box,
  size: number,
  { year, turn = false }: { year: boolean; turn?: boolean },
): GapWords | null {
  const long = gapDates(g, { year }),
    short = gapDates(g, { year, short: true }),
    days = gapLength(g),
    pad = size * 0.7;
  const title = NO_READINGS_WIDTH * size;
  for (const dates of [long, short]) {
    if (!turn && Math.max(title * 1.5, widthOf(dates, size)) + 2 * pad <= box.w)
      return { lines: [NO_READINGS, dates, days], how: 'wide' };
  }
  const [from = '', to] = short.split(' to '),
    stack = to ? [from, `to ${to}`] : [from];
  if (!turn && Math.max(title, ...stack.map((l) => widthOf(l, size))) + pad <= box.w)
    return { lines: [NO_READINGS, ...stack, days], how: 'stacked' };
  for (const dates of [long, short]) {
    if (Math.max(title, widthOf(dates, size)) + pad <= box.h && box.w >= 2.9 * size)
      return { lines: [NO_READINGS, dates], how: 'turned' };
  }
  const one = `${NO_READINGS}, ${short}`;
  return box.w >= 1.3 * size && widthOf(one, size) + pad <= box.h
    ? { lines: [one], how: 'turned' }
    : null;
}
