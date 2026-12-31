/** From values and days to positions. Plain arithmetic, so it can be tested without a chart. */

export interface ValueAxis {
  readonly from: number;
  readonly to: number;
  /** All written on the axis, the lowest and the highest too. */
  readonly steps: readonly number[];
}

const exact = (n: number) => Number(n.toFixed(6));

/** 1, 2 or 5 times a power of ten: steps that people can count in. Never finer than what the screen can show. */
export function niceStep(span: number, most: number, smallest: number): number {
  const raw = span / most,
    ten = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= raw * 0.999) ?? 10 * ten;
  return exact(Math.max(step, smallest));
}

/**
 * Starts where the values need it and not at zero.
 * Equal or nearly equal values get room above and below, or a change of one would fill the whole height.
 */
export function valueAxis(values: readonly number[], smallest: number, most = 5): ValueAxis {
  const lowest = Math.min(...values),
    highest = Math.max(...values);
  const missing = Math.max(4 * smallest, Math.abs(highest) * 0.04) - (highest - lowest);
  const room = Math.max(0, missing) / 2;
  // No axis below zero for things that can’t be negative.
  const low = lowest >= 0 ? Math.max(0, lowest - room) : lowest - room,
    high = highest + room;
  const step = niceStep(high - low, most, smallest);
  const first = Math.floor(low / step + 1e-6),
    last = Math.ceil(high / step - 1e-6);
  const steps = Array.from({ length: last - first + 1 }, (_, i) => exact((first + i) * step));
  return { from: exact(first * step), to: exact(last * step), steps };
}

/** Whole months, from the month of the first reading to the end of the month of the last one. */
export function monthAxis(first: string, last: string) {
  const a = new Date(first),
    b = new Date(last);
  const count =
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1;
  const start = (i: number) => new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + i, 1));
  const months = Array.from({ length: count }, (_, i) => {
    const d = start(i);
    return { at: d.getTime(), month: d.getUTCMonth(), year: d.getUTCFullYear() };
  });
  return { from: start(0).getTime(), to: start(count).getTime(), months };
}

/** Every how many months a name fits. */
export const monthStep = (widthOfMonth: number, widthOfName: number) =>
  [1, 2, 3, 6].find((n) => n * widthOfMonth >= widthOfName) ??
  12 * Math.max(1, Math.ceil(widthOfName / (12 * widthOfMonth)));

export const linear = (from: number, to: number, a: number, b: number) => (x: number) =>
  a + ((x - from) / (to - from)) * (b - a);
