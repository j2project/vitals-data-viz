/** Made up. One invented person, written by hand, because each series has to show one certain problem. */

export interface Quantity {
  readonly value?: number;
  /** “<” and the like. The lab knows only that the value is under or over this number. */
  readonly comparator?: string;
  readonly unit?: string;
  readonly system?: string;
  readonly code?: string;
}

export interface Coded {
  readonly coding?: readonly { readonly system: string; readonly code: string }[];
}

/** The part of a FHIR R4 Observation that the charts read. What FHIR lets a record leave out can be missing here too. */
export interface Observation {
  readonly resourceType: 'Observation';
  readonly id?: string;
  readonly status: string;
  readonly code: Coded;
  readonly subject?: { readonly reference?: string };
  readonly effectiveDateTime?: string;
  readonly valueQuantity?: Quantity;
  readonly component?: readonly { readonly code: Coded; readonly valueQuantity?: Quantity }[];
  readonly referenceRange?: readonly {
    readonly low?: Quantity;
    readonly high?: Quantity;
    readonly text?: string;
  }[];
}

export const PATIENT = 'Patient/made-up-1';

const loinc = (...codes: string[]): Coded => ({
  coding: codes.map((code) => ({ system: 'http://loinc.org', code })),
});
const amount = (value: number, code: string, unit = code): Quantity => ({
  value,
  unit,
  system: 'http://unitsofmeasure.org',
  code,
});
const mgdl = (value: number) => amount(value, 'mg/dL');
const mmol = (value: number) => amount(value, 'mmol/L');
const kg = (value: number) => amount(value, 'kg');
const lb = (value: number) => amount(value, '[lb_av]', 'lb');

const observation = (
  id: string,
  code: Coded,
  effectiveDateTime: string,
  rest: Partial<Observation>,
): Observation => ({
  resourceType: 'Observation',
  id,
  status: 'final',
  code,
  subject: { reference: PATIENT },
  effectiveDateTime,
  ...rest,
});

const pressure = (id: string, time: string, top: number, bottom: number) =>
  observation(id, loinc('85354-9'), time, {
    component: [
      { code: loinc('8480-6'), valueQuantity: amount(top, 'mm[Hg]', 'mmHg') },
      { code: loinc('8462-4'), valueQuantity: amount(bottom, 'mm[Hg]', 'mmHg') },
    ],
  });
const heart = (id: string, time: string, value: number, status = 'final') =>
  observation(id, loinc('8867-4'), time, { status, valueQuantity: amount(value, '/min') });
const oxygen = (id: string, time: string, value: number) =>
  observation(id, loinc('2708-6', '59408-5'), time, { valueQuantity: amount(value, '%') });
const weight = (id: string, time: string, valueQuantity: Quantity) =>
  observation(id, loinc('29463-7'), time, { valueQuantity });

const example = (low: Quantity, high: Quantity) => [{ low, high, text: 'example range' }];
/** Glucose has one code for mass and another for moles. */
const inMass = (id: string, time: string, valueQuantity: Quantity, low: number, high: number) =>
  observation(id, loinc('2345-7'), time, {
    valueQuantity,
    referenceRange: example(mgdl(low), mgdl(high)),
  });
const inMoles = (id: string, time: string, value: number, low: number, high: number) =>
  observation(id, loinc('14749-6'), time, {
    valueQuantity: mmol(value),
    referenceRange: example(mmol(low), mmol(high)),
  });

export const RECORDS: readonly Observation[] = [
  // Nothing in April and May.
  pressure('bp-01', '2026-01-06T09:10:00Z', 138, 88),
  pressure('bp-02', '2026-01-27T08:45:00Z', 134, 86),
  pressure('bp-03', '2026-02-10T09:05:00Z', 136, 84),
  pressure('bp-04', '2026-03-04T10:20:00Z', 128, 82),
  pressure('bp-05', '2026-03-31T09:00:00Z', 130, 80),
  pressure('bp-06', '2026-06-02T08:30:00Z', 142, 90),
  pressure('bp-07', '2026-06-23T09:15:00Z', 139, 88),
  pressure('bp-08', '2026-07-21T08:50:00Z', 133, 85),
  pressure('bp-09', '2026-08-18T09:40:00Z', 135, 84),
  pressure('bp-10', '2026-09-08T08:35:00Z', 129, 83),
  pressure('bp-11', '2026-10-06T09:25:00Z', 131, 80),
  pressure('bp-12', '2026-11-03T10:05:00Z', 126, 81),
  pressure('bp-13', '2026-12-08T09:30:00Z', 128, 79),

  // One entered in error. Its spike must not be drawn.
  heart('hr-01', '2026-01-06T09:10:00Z', 78),
  heart('hr-02', '2026-01-27T08:45:00Z', 74),
  heart('hr-03', '2026-02-10T09:05:00Z', 76),
  heart('hr-04', '2026-03-10T07:55:00Z', 71),
  heart('hr-05', '2026-03-17T08:20:00Z', 188, 'entered-in-error'),
  heart('hr-06', '2026-04-07T08:10:00Z', 73),
  heart('hr-07', '2026-05-05T07:50:00Z', 75),
  heart('hr-08', '2026-06-02T08:30:00Z', 80),
  heart('hr-09', '2026-06-23T09:15:00Z', 77),
  heart('hr-10', '2026-07-21T08:50:00Z', 72),
  heart('hr-11', '2026-08-18T09:40:00Z', 74),
  heart('hr-12', '2026-09-08T08:35:00Z', 70),
  heart('hr-13', '2026-10-06T09:25:00Z', 73),
  heart('hr-14', '2026-11-03T10:05:00Z', 71),
  heart('hr-15', '2026-12-08T09:30:00Z', 72),

  // Nearly all the same, and two readings at one time.
  oxygen('ox-01', '2026-01-06T09:12:00Z', 97),
  oxygen('ox-02', '2026-02-10T09:07:00Z', 97),
  oxygen('ox-03', '2026-03-10T07:57:00Z', 97),
  oxygen('ox-04', '2026-04-07T08:12:00Z', 97),
  oxygen('ox-05', '2026-05-05T07:52:00Z', 97),
  oxygen('ox-06', '2026-06-02T08:32:00Z', 97),
  oxygen('ox-07', '2026-07-07T08:15:00Z', 97),
  oxygen('ox-08', '2026-08-11T08:40:00Z', 97),
  oxygen('ox-09', '2026-08-11T08:40:00Z', 95),
  oxygen('ox-10', '2026-09-08T08:37:00Z', 97),
  oxygen('ox-11', '2026-10-06T09:27:00Z', 97),
  oxygen('ox-12', '2026-11-10T09:02:00Z', 96),
  oxygen('ox-13', '2026-12-08T09:32:00Z', 97),

  // Two units, a range that changes in July, one “under 40”, and one that isn’t final.
  inMass('gl-01', '2026-01-13T08:00:00Z', mgdl(92), 70, 99),
  inMass('gl-02', '2026-03-10T08:05:00Z', mgdl(104), 70, 99),
  inMoles('gl-03', '2026-05-12T07:50:00Z', 5.3, 3.9, 5.5),
  inMass('gl-04', '2026-07-14T08:10:00Z', mgdl(101), 74, 106),
  inMass('gl-05', '2026-08-04T08:00:00Z', { ...mgdl(40), comparator: '<' }, 74, 106),
  inMoles('gl-06', '2026-09-15T07:55:00Z', 5.6, 4.1, 5.9),
  inMass('gl-07', '2026-11-10T08:20:00Z', mgdl(112), 74, 106),
  {
    ...inMass('gl-08', '2026-12-22T08:05:00Z', mgdl(97), 74, 106),
    status: 'preliminary',
  },

  // Two units, and only four readings in a year.
  weight('wt-01', '2026-01-12T09:00:00Z', lb(181.9)),
  weight('wt-02', '2026-03-09T09:00:00Z', kg(82.1)),
  weight('wt-03', '2026-08-03T09:00:00Z', lb(178.4)),
  weight('wt-04', '2026-12-07T09:00:00Z', kg(81.7)),
];
