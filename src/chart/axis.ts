/** The numbers and the months on the two axes. */
import { monthName } from '../dates';
import { readingsOf } from '../domain';
import type { Reading, Series } from '../domain';
import { show, smallestStep } from '../units';
import type { Unit } from '../units';
import { axisSentence } from '../words/drawing';
import type { View } from '../words/parts';
import { widthOf } from './labels';
import { monthStep, valueAxis } from './scale';
import type { monthAxis } from './scale';

/** The axis reaches every value and every range. “Under 40” needs room below 40. */
export function axisOf(readings: readonly Reading[], unit: Unit) {
  const step = smallestStep(unit);
  const reach = readings.flatMap(({ values, limit, range }) => {
    const beyond = limit === 'under' || limit === 'at most' ? -step : limit ? step : 0;
    const ends = [range?.low, range?.high].filter((v) => v !== undefined);
    return [...values, ...values.map((v) => v + beyond), ...ends];
  });
  return valueAxis(reach, step);
}

/** Whole numbers stay whole: 84 and not 84.0. */
export const axisNumber = ({ steps }: { steps: readonly number[] }, unit: Unit) =>
  steps.every(Number.isInteger) ? String : (v: number) => show(v, unit);

/** Empty without readings, because then there is no axis. */
export function axisWords(series: Series): string {
  const readings = readingsOf(series),
    { unit } = series;
  if (readings.length === 0) return '';
  const axis = axisOf(readings, unit),
    say = axisNumber(axis, unit);
  return axisSentence(say(axis.from), say(axis.to), unit);
}

export function monthWords(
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
