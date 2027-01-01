<img src="public/favicon.svg" width="56" alt="">

# Vitals and Labs Charts

[![Check and publish](https://github.com/j2project/vitals-data-viz/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/j2project/vitals-data-viz/actions/workflows/check.yml)

Five charts of vital signs and lab results that show what was measured, and also what wasn’t. Where nobody measured, the line stops and the chart says so, with the dates.

**[Try it](https://j2project.github.io/vitals-data-viz/)** · [Technical specification](docs/technical-specification.md) · [Design decisions](docs/design-decisions.md) · [Release notes](docs/releases/0.1.0.md)

![A blood pressure chart for 2026. The lines stop at the end of March and start again in June. The space between says: No readings, April 1 to June 1, 62 days.](docs/images/blood-pressure-with-a-gap.png)

> Demonstration with made-up data. Not for clinical use.

## The problem

Somebody’s blood pressure was taken in March and then again in June. A chart tool draws a line between the two unless somebody tells it not to. That line says the pressure moved evenly through April and May, and nobody knows that.

The same thing happens in smaller ways. A lab writes “under 40”, and the chart draws a dot at 40. A band for “normal” appears that no lab has given. A result that isn’t final looks like all the others.

## What I designed

**A gap is a thing of its own.** The rules turn health records into a list of pieces: a line, a point or a gap. The chart joins what is inside a line piece, and the only code that joins readings accepts nothing else. Handing it the whole list, with the gap in it, is a type error.

**Three ways to read the same list.** Each series has a chart, a table and a text. All three get the same readings from the same rules, so nobody has to see a line to know what was measured.

**Marks and words, not colors.** “Under 40” is an open mark that stands alone, with the words “not joined”. Outside the range on the record is a diamond with the word “above” or “below”. Not final is a half-filled mark. All of it still reads in gray.

**One switch for two readers.** The dense view uses the words of clinicians, the plain one everyday words and larger letters. The readings are the same, because leaving something out for patients would be a decision about them, without them.

**What it won’t do:** say whether a value is good or bad, draw an arrow for a trend, or show a range that isn’t on the record. It can’t know those things.

![A glucose chart in the plain view. One open mark stands alone and says “under 40, not joined, below the range”. The band for the range has a step in July, and the last mark is half-filled and says “not final”.](docs/images/glucose-plain-view.png)

## See it in two minutes

1. Look at the blood pressure. The record has nothing for April and May, so there is no line. Move the slider under the chart and read the value above it.
2. Open **Glucose** and go to August 4. The lab wrote only “under 40”. The mark is open and no line touches it. The text under the chart says why the line stops there.
3. Press **mmol/L**, then **Plain**. Every number changes, no reading does.
4. Open **Weight** and press **Table**. Every reading is there with its value as it was recorded, and the two gaps have rows of their own.

## What this shows

| Skill | Where to look |
|---|---|
| Designing for what isn’t known | The gap, “under 40” and “not final”. [Why a gap stays a gap](docs/adr/0002-a-gap-stays-a-gap.md) |
| Drawing data without a chart library | Axis, marks and a free place for every word, in [`src/chart`](src/chart). The chart alone is 9.6 kB compressed |
| Working with health records | FHIR Observations with LOINC codes and UCUM units. [`src/reading.ts`](src/reading.ts) leaves out what it can’t trust, and the page names each record and says why |
| Accessibility as part of the design | A table and a text for each chart, and the browser’s own slider. [`e2e/drawing.spec.ts`](e2e/drawing.spec.ts) measures the colors of the drawn lines and words |
| Writing for two readers | Every sentence about the readings comes from [`src/words`](src/words), and a test looks for words that judge or advise |
| Being open about mistakes | [Defects](docs/defects.md): what was wrong while it was built, what an independent AI review found, and for nearly all of it the test that would catch it now |

![The idea as a drawing: a line of readings stops, a space says “No readings, April, May”, and the line starts again.](docs/images/architecture.svg)

How the parts fit together is in the [architecture](docs/architecture.md), and what could go wrong in the [threat model](docs/threat-model.md).

## Run it

You need Node 22 or newer. There’s no account to create and no key to add.

```console
npm ci
npm run dev
```

`npm run check` runs everything: types, lint, unit tests, the build and the browser tests. The browser tests look for WCAG 2.2 AA problems in light and dark, they check the layout at five widths from 320 to 1440 px, and they read each mark against the numbers and months printed on the axes. They use the Chrome on your computer.

## Limits

- One made-up person and 53 made-up records, written by hand. The ranges are examples.
- The number of days that counts as a gap is a choice for this demo, not a medical rule. It stands under each chart.
- Days are counted in UTC. A real version would use the time zone of the patient.
- A date in the future isn’t questioned. A wrong year on a record makes a long gap.
- It’s built for up to about 200 readings in a series. No zoom, no drag, no live values.
- A range on a blood pressure isn’t drawn. The text says when a record has one.
- No clinician, no patient and nobody with a screen reader has tried it yet. The automated accessibility checks pass, and that isn’t the same.
- Only Chrome has been tested, and no real phone.
- With the browser’s text at twice the size on a phone, the name of the app runs behind the two buttons in the header. The charts, the table and the text still fit. The header is a shared part, so it has to be fixed there.
- Nothing is saved except the light or dark theme.

## Related work

The buttons, tabs and themes come from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components). See more at [j2pro.net/portfolio](https://j2pro.net/portfolio/).

## Credits

Designed and directed by Julian Gutierrez, built with AI coding tools, reviewed and tested. MIT license. Fonts: Inter and Space Grotesk, under the SIL Open Font License.
