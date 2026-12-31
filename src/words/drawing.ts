/** The sentences about the drawing: how it’s drawn, and everything that has no room in it. */
import { readingsOf } from '../domain';
import type { Gap, Group, Series } from '../domain';
import type { Unit } from '../units';
import { gapDates, gapLength, gapTitle, severalYears, valueWords, withUnit } from './parts';
import type { View } from './parts';
import { rangesInWords } from './series';

/** What a mark looks like, and with it what it says. */
export interface Look {
  /** A diamond is outside the range on the record. */
  readonly shape: 'circle' | 'diamond';
  /** Open: “under 40”. Half: not final. Dot: both. */
  readonly fill: 'full' | 'open' | 'half' | 'dot';
  readonly group: Group;
}

/** Why a line is there, and why it stops where there is no gap. */
export function lineRule(s: Series): string {
  const limited = readingsOf(s).find((r) => r.limit);
  const never = limited
    ? ` A value such as “${valueWords(limited, s, 'dense')}” is never joined.`
    : '';
  return `A line joins two readings that are at most ${s.longestGapInDays} days apart. That number is a choice for this demo, not a medical rule.${never}`;
}

/** Said under the chart, because an axis that starts at 70 makes small changes look large. */
export const axisSentence = (from: string, to: string, unit: Unit) =>
  `The axis runs from ${from} to ${withUnit(to, unit, 'dense')}${Number(from) === 0 ? '' : ' and doesn’t start at zero'}.`;

const NUMBERS: Readonly<Record<View, string>> = {
  dense: 'The upper line is systolic, the lower one diastolic.',
  plain: 'The upper line is the top number, the lower one the bottom number.',
};
const sharing = (by: 'time' | 'day') => (m: Look) =>
  m.group.by === by && m.group.readings.length > 1;
const KEY: readonly (readonly [(m: Look) => boolean, string])[] = [
  [(m) => m.shape === 'diamond', 'A diamond is outside the range on the record.'],
  [(m) => m.fill === 'half', 'A half-filled mark isn’t final.'],
  [(m) => m.fill === 'open', 'An open mark is only “under” or “over” a number.'],
  [
    (m) => m.fill === 'dot',
    'An open mark with a dot is only “under” or “over” a number, and isn’t final.',
  ],
  [sharing('time'), 'Marks above or beside each other can have the same time.'],
  [sharing('day'), 'Marks above or beside each other can be from the same day, in no known order.'],
];

export interface NoRoom {
  readonly gaps: readonly Gap[];
  /** The names of the two numbers of a blood pressure. */
  readonly names: boolean;
  readonly ranges: boolean;
  readonly marks: readonly Look[];
}

/** Empty when everything has its place in the drawing. */
export function noRoomWords(s: Series, view: View, { gaps, names, ranges, marks }: NoRoom): string {
  const year = severalYears(readingsOf(s));
  return [
    ...gaps.map((g) => `${gapTitle(g)} from ${gapDates(g, { year })}, ${gapLength(g)}.`),
    names && NUMBERS[view],
    ranges && `The band is the example range on the record: ${rangesInWords(s, view)}.`,
    marks.length > 0 && 'Not every mark has room for its word.',
    ...KEY.map(([fits, words]) => marks.some(fits) && words),
  ]
    .filter(Boolean)
    .join(' ');
}
