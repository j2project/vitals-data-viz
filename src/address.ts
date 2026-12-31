/** The address can come from anybody, so only words from these lists get through. Nothing from it is shown or run. */
import { KINDS } from './domain';
import type { Kind } from './domain';
import type { Unit } from './units';
import type { View } from './words/parts';

const UNITS: ReadonlyMap<string, Unit> = new Map([
  ['mmhg', 'mmHg'],
  ['permin', '/min'],
  ['percent', '%'],
  ['mgdl', 'mg/dL'],
  ['mmol', 'mmol/L'],
  ['kg', 'kg'],
  ['lb', 'lb'],
]);
const VIEWS: ReadonlyMap<string, View> = new Map([
  ['dense', 'dense'],
  ['plain', 'plain'],
]);

export interface Place {
  readonly kind: Kind;
  readonly unit: Unit;
  readonly view: View;
}
export type Address =
  | ({ readonly is: 'known' } & Place)
  /** What it didn’t know, and the closest place it does know. */
  | { readonly is: 'unknown'; readonly what: 'series' | 'unit' | 'view'; readonly instead: Place };

const start = (kind: Kind): Place => ({ kind, unit: kind.units[0], view: 'dense' });

/** Reads “glucose?unit=mmol&view=plain”. An empty address is the start: blood pressure. */
export function readAddress(text: string): Address {
  const [path = '', ...rest] = text.split('?');
  const kind = path === '' ? KINDS[0] : KINDS.find((k) => k.key === path);
  if (!kind) return { is: 'unknown', what: 'series', instead: start(KINDS[0]) };
  const asked = new URLSearchParams(rest.join('?')),
    [unitWord, viewWord] = [asked.get('unit'), asked.get('view')];
  const unit = unitWord === null ? kind.units[0] : UNITS.get(unitWord);
  if (!unit || !kind.units.includes(unit))
    return { is: 'unknown', what: 'unit', instead: start(kind) };
  const view = viewWord === null ? 'dense' : VIEWS.get(viewWord);
  if (!view) return { is: 'unknown', what: 'view', instead: { ...start(kind), unit } };
  return { is: 'known', kind, unit, view };
}

const wordFor = (unit: Unit) => [...UNITS].find(([, u]) => u === unit)?.[0] ?? '';

/** The way back into the address bar. What is the same as the start stays out. */
export function writeAddress({ kind, unit, view }: Place): string {
  const asked = new URLSearchParams();
  if (unit !== kind.units[0]) asked.set('unit', wordFor(unit));
  if (view !== 'dense') asked.set('view', view);
  const said = asked.toString();
  return `#/${kind.key}${said && `?${said}`}`;
}
