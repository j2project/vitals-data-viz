import { useState } from 'react';
import {
  Button,
  Heading,
  Shell,
  TabPanel,
  Tabs,
  useFreshPage,
  usePageTitle,
  useRoute,
} from './system';
import type { IconName } from './system';
import { readAddress, writeAddress } from './address';
import type { Address, Place } from './address';
import { Chart } from './chart/Chart';
import { Table } from './chart/Table';
import { axisWords } from './chart/axis';
import { KINDS, readingsOf, toSeries } from './domain';
import type { SeriesKey } from './domain';
import { PATIENT, RECORDS } from './records';
import { FACTORS } from './units';
import type { Unit } from './units';
import { lineRule } from './words/drawing';
import { NAMES } from './words/parts';
import type { View } from './words/parts';
import { codesOf, summary } from './words/series';

const APP = 'Vitals and Labs Charts';

const NAV: Readonly<Record<SeriesKey, { label: string; icon: IconName }>> = {
  'blood-pressure': { label: 'Blood pressure', icon: 'gauge' },
  'heart-rate': { label: 'Heart rate', icon: 'heart' },
  oxygen: { label: 'Oxygen', icon: 'condition' },
  glucose: { label: 'Glucose', icon: 'lab' },
  weight: { label: 'Weight', icon: 'scale' },
};
const VIEWS: readonly { view: View; label: string; tip: string }[] = [
  {
    view: 'dense',
    label: 'Dense',
    tip: 'Smaller, with the words clinicians use. The readings are the same',
  },
  {
    view: 'plain',
    label: 'Plain',
    tip: 'Larger, in everyday words. The readings are the same',
  },
];

const open = (place: Place) => {
  window.location.hash = writeAddress(place);
};

function unitTip(unit: Unit): string {
  const pair = FACTORS.find((f) => f.one === unit || f.of === unit);
  return pair
    ? `Shows every value in ${unit}. 1 ${pair.one} is ${pair.is} ${pair.of}`
    : `Shows every value in ${unit}`;
}

function Switches({ place }: { place: Place }) {
  const { kind, unit, view } = place;
  return (
    <div className="bar__end">
      <div className="switch" role="group" aria-label="View">
        {VIEWS.map((v) => (
          <Button
            key={v.view}
            variant="quiet"
            aria-pressed={v.view === view}
            tip={v.tip}
            onClick={() => open({ ...place, view: v.view })}
          >
            {v.label}
          </Button>
        ))}
      </div>
      {kind.units.length > 1 && (
        <div className="switch" role="group" aria-label="Unit">
          {kind.units.map((u) => (
            <Button
              key={u}
              variant="quiet"
              aria-pressed={u === unit}
              tip={unitTip(u)}
              onClick={() => open({ ...place, unit: u })}
            >
              {u}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

type Tab = 'chart' | 'table';

function SeriesPage({ place, tab, onTab }: { place: Place; tab: Tab; onTab: (t: Tab) => void }) {
  const { kind, unit, view } = place;
  const series = toSeries(RECORDS, kind, unit, PATIENT),
    words = summary(series, view),
    name = NAMES[kind.key][view];
  // Null is the last reading, whichever that is.
  const [chosen, choose] = useState<number | null>(null);
  usePageTitle(APP, name);
  return (
    <div className="stack" data-view={view}>
      <header className="intro">
        <h1>{name}</h1>
        <p className="intro__lead">{words.lead}</p>
        {words.means && <p className="intro__means">{words.means}</p>}
      </header>
      <div className="bar">
        <Tabs<Tab>
          label="Chart or table"
          idBase="show"
          items={[
            { key: 'chart', label: 'Chart' },
            { key: 'table', label: 'Table' },
          ]}
          value={tab}
          onChange={onTab}
        />
        <Switches place={place} />
      </div>
      <div className="j-card">
        <TabPanel idBase="show" k={tab} active>
          {tab === 'chart' ? (
            <Chart
              series={series}
              view={view}
              selected={chosen ?? readingsOf(series).length - 1}
              onSelect={choose}
            />
          ) : (
            <Table series={series} view={view} caption={`${name}. ${words.lead}`} />
          )}
        </TabPanel>
      </div>
      <div className="under">
        <section className="stack stack--s">
          <h2>In words</h2>
          <ul className="under__words">
            {words.rest.map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </section>
        <section className="stack stack--s">
          <h2>How it’s drawn</h2>
          <p className="under__how">
            {lineRule(series)} {tab === 'chart' && axisWords(series)} Days are counted in UTC. LOINC{' '}
            {codesOf(kind.key).join(', ')}.
          </p>
        </section>
      </div>
    </div>
  );
}

type NotKnown = Extract<Address, { is: 'unknown' }>;
const UNKNOWN: Readonly<Record<NotKnown['what'], string>> = {
  series: 'The address asks for a series that isn’t here. There are five of them.',
  unit: 'The address asks for a unit that this series doesn’t have.',
  view: 'The address asks for a view that isn’t here. There are two, dense and plain.',
};

function Unknown({ what, instead }: NotKnown) {
  usePageTitle(APP, 'Not found');
  return (
    <div className="stack">
      <Heading level={1} icon="search">
        Nothing at this address
      </Heading>
      <p>{UNKNOWN[what]}</p>
      <div>
        <Button
          variant="primary"
          icon="arrowRight"
          tip="Opens the closest chart that exists"
          onClick={() => open(instead)}
        >
          Show {NAMES[instead.kind.key].dense.toLowerCase()}
        </Button>
      </div>
    </div>
  );
}

export function App() {
  const address = readAddress(useRoute()),
    [tab, setTab] = useState<Tab>('chart');
  const known = address.is === 'known' ? address : null;
  useFreshPage(known?.kind.key ?? 'unknown');
  return (
    <Shell
      name={APP}
      slug="vitals-data-viz"
      purpose="Five charts that show what was measured, and also what wasn’t. Each comes with a table and a text from the same readings."
      caseStudy={false}
      nav={KINDS.map((kind) => ({
        href: writeAddress({ kind, unit: kind.units[0], view: known?.view ?? 'dense' }),
        ...NAV[kind.key],
        current: kind === known?.kind,
      }))}
      tryThis={[
        'Look at the blood pressure. The record has nothing for April and May, so there is no line.',
        'Open Glucose and go to August 4. The lab wrote only “under 40”, so the mark is open and stands alone.',
        'Change the unit to mmol/L, then the view to Plain. The readings stay the same.',
        'Open Weight, then the table. It has every reading, and the two gaps between them.',
      ]}
      limits={[
        'The person and every record are made up. The ranges are examples.',
        'It never says whether a value is good or bad.',
        'It’s built for up to about 200 readings in a series, not for live values.',
        'A date in the future isn’t questioned. A wrong year on a record makes a long gap.',
        'No clinician, no patient and nobody with a screen reader has tried it yet.',
      ]}
    >
      {address.is === 'known' ? (
        <SeriesPage key={address.kind.key} place={address} tab={tab} onTab={setTab} />
      ) : (
        <Unknown {...address} />
      )}
    </Shell>
  );
}
