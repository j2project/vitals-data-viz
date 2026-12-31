export type Unit = 'mmHg' | '/min' | '%' | 'mg/dL' | 'mmol/L' | 'kg' | 'lb';

/** UCUM, the unit codes that FHIR uses. A unit that isn’t on this list isn’t guessed. */
const UCUM: ReadonlyMap<string, Unit> = new Map([
  ['mm[Hg]', 'mmHg'],
  ['/min', '/min'],
  ['%', '%'],
  ['mg/dL', 'mg/dL'],
  ['mmol/L', 'mmol/L'],
  ['kg', 'kg'],
  ['[lb_av]', 'lb'],
]);

export const unitOf = (q: { system?: string; code?: string }): Unit | null =>
  q.system === 'http://unitsofmeasure.org' ? (UCUM.get(q.code ?? '') ?? null) : null;

/** One written factor for each pair. The way back divides by the same number, so the two can’t drift apart. */
export const FACTORS = [
  // The molar mass of glucose is 180.156 g/mol, and a deciliter is a tenth of a liter. Right for glucose only.
  { one: 'mmol/L', is: 18.0156, of: 'mg/dL' },
  // The legal definition of the pound.
  { one: 'lb', is: 0.45359237, of: 'kg' },
] as const satisfies readonly { one: Unit; is: number; of: Unit }[];

/** Multiplying leaves a trace in the last digits, 99.08579999999999 for 99.0858. No record is that exact. */
const FINEST = 12;
const clean = (value: number) => Number(value.toFixed(FINEST));

/** Not rounded for the screen. Null when there is no factor, so two units can never share an axis by accident. */
export function convert(value: number, from: Unit, to: Unit): number | null {
  if (from === to) return value;
  for (const f of FACTORS) {
    if (f.one === from && f.of === to) return clean(value * f.is);
    if (f.of === from && f.one === to) return clean(value / f.is);
  }
  return null;
}

const DECIMALS: Readonly<Record<Unit, number>> = {
  mmHg: 0,
  '/min': 0,
  '%': 0,
  'mg/dL': 0,
  'mmol/L': 1,
  kg: 1,
  lb: 1,
};

/** The only place that rounds, and only for the screen. More decimals only where they say something: 99.4, but 99 and not 99.0. */
export function show(value: number, unit: Unit, decimals = DECIMALS[unit]): string {
  const usual = value.toFixed(DECIMALS[unit]),
    fine = value.toFixed(decimals);
  return Number(fine) === Number(usual) ? usual : fine;
}

/** The first number of decimals, from the usual one up, with which the screen says what is true. */
export function decimalsUntil(unit: Unit, agrees: (rounded: (v: number) => number) => boolean) {
  let n = DECIMALS[unit];
  while (n < FINEST && !agrees((v) => Number(v.toFixed(n)))) n++;
  return n;
}

/** The smallest difference the screen usually shows in this unit. */
export const smallestStep = (unit: Unit) => 10 ** -DECIMALS[unit];
