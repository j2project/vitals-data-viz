import type { Page } from '@playwright/test';

/** Every screen and state a person can meet. The accessibility, layout and picture scripts all use this list. */
export interface View {
  name: string;
  path: string;
  go?: (page: Page) => Promise<void>;
}

/** The slider is the browser’s own, so it takes a value like any other field. Readings are counted from 1. */
export const goTo = (page: Page, reading: number) =>
  page.getByRole('slider', { name: 'Go through the readings' }).fill(String(reading));
export const showTable = (page: Page) => page.getByRole('tab', { name: 'Table' }).click();

export const VIEWS: readonly View[] = [
  { name: 'Blood pressure with a gap', path: '/' },
  { name: 'Blood pressure, plain view', path: '/#/blood-pressure?view=plain' },
  { name: 'Blood pressure, table', path: '/#/blood-pressure', go: showTable },
  { name: 'Heart rate, one left out', path: '/#/heart-rate' },
  { name: 'Oxygen, two at the same time', path: '/#/oxygen', go: (p) => goTo(p, 9) },
  { name: 'Glucose, under 40', path: '/#/glucose', go: (p) => goTo(p, 5) },
  { name: 'Glucose, plain view', path: '/#/glucose?view=plain' },
  { name: 'Glucose in mmol per liter', path: '/#/glucose?unit=mmol' },
  { name: 'Glucose, table', path: '/#/glucose?view=plain', go: showTable },
  { name: 'Weight, two gaps', path: '/#/weight' },
  { name: 'Weight in pounds, plain view', path: '/#/weight?unit=lb&view=plain' },
  { name: 'An address that isn’t known', path: '/#/glucose?unit=stone' },
  {
    name: 'About',
    path: '/',
    go: (p) => p.getByRole('button', { name: 'About this prototype' }).click(),
  },
];
