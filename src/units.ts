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

/** Not rounded. Null when there is no factor, so two units can never share an axis by accident. */
export function convert(value: number, from: Unit, to: Unit): number | null {
  if (from === to) return value;
  for (const f of FACTORS) {
    if (f.one === from && f.of === to) return value * f.is;
    if (f.of === from && f.one === to) return value / f.is;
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

/** The only place that rounds, and only for the screen. */
export const show = (value: number, unit: Unit) => value.toFixed(DECIMALS[unit]);

/** The smallest difference the screen can show in this unit. */
export const smallestStep = (unit: Unit) => 10 ** -DECIMALS[unit];
