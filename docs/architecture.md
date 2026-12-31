# Architecture: Vitals and Labs Charts

Status: built, version 0.1.0. December 31, 2026.

![A line that stops in March and starts again in June, with the words “no readings” between.](images/architecture.svg)

A page of charts and the rules behind them. The idea that shapes it: **chart, table and text are three views of one list of readings.** The table has every reading. The text sums them up. What has no room in the drawing is said right under it. Neither the chart nor the text can hold a reading that isn’t in the list.

## What drove the design

| # | Quality | Target | Measured by | State |
|---|---|---|---|---|
| Q1 | Nothing added | 0 line pieces across a gap, in all 5 series | Unit test that counts the pieces | Checked on every push |
| Q2 | Same readings without seeing | 100 of 100 readings of a chart are in its table, in the same order | Unit test | Checked on every push |
| Q3 | Size | The chart code alone is under 15 kB compressed, without React | `npm run build` makes a second small build with only the chart, and stops when it’s too large | Measured, 2026-12-31: 9.6 kB, styles included. Checked on every push |
| Q4 | Accessibility | 0 findings in automated WCAG 2.2 AA checks, in every view | axe in the browser tests | Checked on every push |

**Limits we were given:** GitHub Pages only. Made-up data. No chart library without a written reason. React 19.3, Vite 8.4, TypeScript 6.0: the lint tools don’t accept TypeScript 7 yet.

**The three choices with the highest price**
1. No chart library, so everything a library gives for free has to be built or left out. [0001](adr/0001-our-own-svg-and-no-chart-library.md)
2. Lines break. The charts look less finished than the ones people know. [0002](adr/0002-a-gap-stays-a-gap.md)
3. No range unless the record has one. Many charts will have none. [0003](adr/0003-ranges-come-from-the-record.md)

**What this doesn’t solve**
- Large amounts of data. It’s built for up to about 200 readings, not for a monitor beside a bed.
- What a value means for a patient.
- Whether people understand it. Nobody has tried it yet.

## Context

```mermaid
flowchart LR
  %% view: context
  accTitle: Who and what is around the charts
  accDescr: The charts get measurements from records. A clinician reads the dense view and a patient the plain one. Other apps can use the chart as a part.
  records[(Made-up records)] -->|measurements| charts[Charts]
  charts -->|dense view| clinician([Clinician])
  charts -->|plain view| patient([Patient])
  charts -->|the same part| apps([Other apps])
```

Rounded ends are people and systems that aren’t ours. Rectangles are our code. Cylinders are stored data.

## Parts

```mermaid
flowchart TB
  %% view: parts
  accTitle: The parts of the charts and what each may use
  accDescr: The page reads the address, asks the series rules for a list of readings and hands it to the chart, the table and the text. The chart gets its places from the layout, which uses the scale and the words. The series rules use units and days and read the made-up records.
  page[Page] -->|the words in the address| address[Address]
  page -->|one series| rules[Series rules]
  rules -->|value and unit| units[Units]
  rules -->|dates| days[Days]
  records[(Records)] -->|Observations| rules
  page -->|list of readings| chart[Chart]
  page -->|the same list| table[Table]
  page -->|the same list| words[Text]
  chart -->|the list and a width| layout[Layout]
  layout -->|values to positions| scale[Scale]
  layout -->|what has no room| words
  page -->|buttons, tabs, frame| system[Shared parts]
```

| Box | File | Job | May use |
|---|---|---|---|
| Page | `src/App.tsx`, `src/main.tsx` | Chooses series, unit and view | Everything below |
| Address | `src/address.ts` | Lets only known words through | Series rules |
| Series rules | `src/domain.ts`, `src/reading.ts` | From a record to a reading or the reason why not, and from readings to lines, points and gaps | Units, Days |
| Units | `src/units.ts` | Two factors, there and back, and rounding for the screen | Nothing |
| Days | `src/dates.ts` | Whole dates, days between them, dates in words. All in UTC | Nothing |
| Records | `src/records.ts` | The made-up Observations | Nothing |
| Chart | `src/chart/Chart.tsx`, `src/chart/Picture.tsx` | Draws SVG, with one slider under it to go from reading to reading | Layout, Text, Series rules, Days |
| Layout | `src/chart/layout.ts`, `src/chart/bands.ts`, `src/chart/axis.ts`, `src/chart/labels.ts` | Where each mark, line, gap, range and word goes, in pixels. A pure function | Scale, Text, Series rules, Units, Days |
| Table | `src/chart/Table.tsx` | A plain HTML table | Text, Series rules, Days |
| Text | `src/words` | One sentence above the chart, the others under it, the words for one reading, and what the drawing has no room for | Series rules, Units, Days |
| Scale | `src/chart/scale.ts` | Axis, steps, positions | Nothing |
| Shared parts | `src/system` | Buttons, tabs, header and themes, a copy from Healthcare AI Components | Nothing |

**The rule that holds it together:** `Chart`, `Table` and `words` take the same type, `Series`. It is a list of pieces, and a gap is a piece of its own. One function in the layout, `jointsOf`, joins readings, and it takes a `Line`. A gap has no readings, and a plain list of all readings isn’t a `Line`, so the type check refuses both. A test holds on to that.

```ts
type Reading = {
  time: string;                            // UTC
  values: [number] | [number, number];     // in the unit shown, two for blood pressure
  recorded: string;                        // value and unit as on the record
  final: boolean;                          // false: preliminary
  limit?: 'under' | 'over' | 'at most' | 'at least'; // “under 40”
  range?: { low?: number; high?: number }; // only from the record, at least one side
  rangeUnread?: true;                      // the record has a range that can’t be drawn
  record: string;                          // where it comes from
};

type Group = {                             // mostly one. More when nobody knows their order
  time: string;                            // the time they share, or only the day
  by: 'time' | 'day';
  readings: [Reading, ...Reading[]];
};

type Line = { kind: 'line'; groups: [Group, Group, ...Group[]] }; // two or more, close enough to join
type Point = { kind: 'point'; group: Group };  // alone, or with a value like “under 40”
type Gap = { kind: 'gap'; from: string; to: string; empty: boolean }; // not empty: a record was left out here
type Piece = Line | Point | Gap;

type Side = 'above' | 'below' | 'inside' | 'unknown'; // “under 40” can be on either side of 30

type Series = {
  key: SeriesKey;                          // which of the five. The name depends on the view
  unit: Unit;
  decimals: number;                        // enough that a number and the words beside it agree
  longestGapInDays: number;
  pieces: Piece[];
  leftOut: { record: string; time: string | null; reason: Reason }[]; // one of fifteen written reasons
};
```

## Data flow

```mermaid
flowchart TB
  %% view: data-flow
  accTitle: What travels, and where trust ends
  accDescr: Two trust zones. GitHub Pages delivers the page and its records. The address, which somebody else may have written, says which series to open. Everything else happens inside the browser.
  subgraph outside [Trust zone: outside]
    files[(Files on GitHub Pages)]
    link([A link somebody sent])
  end
  subgraph browser [Trust zone: the visitor's browser]
    rules[Series rules]
    views[Chart, table, text]
  end
  files -->|F1 page and records| rules
  link -->|F2 series, unit, view| rules
  rules -->|F3 readings and gaps| views
```

| Flow | From, to | What travels | How | About a person? | Crosses a line? |
|---|---|---|---|---|---|
| F1 | GitHub Pages to series rules | The page and the made-up records | HTTPS | A made-up person | Yes |
| F2 | The address to series rules | Which series, unit and view | In the page’s address | No | Yes |
| F3 | Series rules to the views | Readings, gaps, ranges, what was left out | Function call | A made-up person | No |

## Main path

```mermaid
sequenceDiagram
  %% view: main-path
  accTitle: From records to a chart with a gap
  accDescr: The page asks for a series. The rules sort the readings, leave out the ones that can’t be used, convert the unit and split the list where a gap is too long. Chart, table and text get the same list.
  participant P as Page
  participant R as Series rules
  participant V as Chart, table, text
  P->>R: Blood pressure, in mmHg
  R->>R: Same patient and type? A status we can use? A value?
  R->>R: Sort by time, convert the unit
  R->>R: Split where a gap is longer than 45 days
  R-->>P: Readings, a gap, readings, and what was left out
  P->>V: The same list to all three
```

## When it fails

There is no failure path view: nothing is fetched after the page has loaded. What can go wrong is in the data:

| What happens | What the person sees | Requirement |
|---|---|---|
| No readings | “No readings.”, and where it looked. No empty axis | R4 |
| All readings left out | “No usable readings.”, and each record with its date and the reason | R4 |
| A unit it doesn’t know | The other readings, and “1 record left out: gl-09 of April 1, unknown unit.” | R10 |
| A record in a gap that can’t be used | “No usable readings” with the dates, and which record it was | R1, R4 |
| A series in the address that doesn’t exist | The page that says so, with a way back | R21 |
| Two readings at the same time | Both, one above the other, or side by side when they’re equal. Lines from their neighbors go to both. Both are in the table | R22 |
| Two readings on one day, and one has only the date | The same, with “on the same day” | R22 |
| “Under 40” with a range of 30 to 100 | “For 1 reading nobody can tell if it’s inside.” | R6 |
| A record has a range that can’t be drawn | The text says so. No band | R6 |
| A mark, a line, a range or a gap has no room for its words | A sentence right under the chart says them | R16, R20 |

There is no states view: a chart has no life of its own. It shows what it’s given.

There is no deployment view: it runs in one place, the visitor’s browser. The checks on GitHub test the same build.

## If it had to grow

| Pressure | First change |
|---|---|
| Thousands of readings | Draw lines on a canvas and keep table and text. Look at libraries again |
| Used by a second app | Move the chart into Healthcare AI Components, as a release of its own |
| Live values | A new design. A chart that moves by itself needs other rules for attention |
