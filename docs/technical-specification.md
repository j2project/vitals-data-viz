# Technical specification: Vitals and Labs Charts

Version 0.1.0. A prototype on made-up data. Not for clinical use.

Status: built, version 0.1.0. December 31, 2026.

## 1. Purpose and scope

Show a series of measurements without adding anything that wasn’t measured, in a form that people can also read without seeing the chart.

**In scope**
- Five made-up series: blood pressure, heart rate, oxygen saturation, glucose and body weight.
- For each: chart, table and text from the same data.
- A dense view for clinicians and a plain one for patients.
- Units: glucose in mg/dL and mmol/L, weight in kg and lb.

**Out of scope:** live data from a device, more than one patient in a chart, zoom and drag, predictions, trend arrows, alarms, and any statement that a value is good or bad.

## 2. Requirements

The number of each requirement stands in the title of its tests.

| ID | The charts must | Checked by |
|---|---|---|
| R1 | Break the line when two readings are further apart than the series allows, and write “No readings” with the dates in the gap | `test/domain.test.ts`, `test/chart.test.tsx`, and `e2e/flow.spec.ts` on the drawn page |
| R2 | Draw a single reading as a point, never as a line | `test/domain.test.ts`, `test/chart.test.tsx` |
| R3 | Show a value such as “under 40” as an open mark with its words, not joined to the line, and no line passes it | `test/domain.test.ts`, `test/chart.test.tsx` |
| R4 | Leave out readings with the status entered in error, cancelled, registered or unknown, or without a value or a whole date, and say how many and why | `test/domain.test.ts`, `test/words.test.ts` |
| R5 | Show a preliminary result with its own mark and the words “not final” | `test/domain.test.ts`, `test/chart.test.tsx` |
| R6 | Draw a range only if the record brings one. Without it, say “No range on the record”. If the record has one that can’t be drawn, say that | `test/domain.test.ts`, `test/chart.test.tsx`, `test/words.test.ts` |
| R7 | Follow a range that changes in the middle of a series, and carry none across a gap | `test/domain.test.ts`, `test/chart.test.tsx` |
| R8 | Draw both blood pressure numbers from their codes, and join the two of one reading | `test/domain.test.ts`, `test/chart.test.tsx` |
| R9 | Convert a unit with one written factor for each pair, and always show the unit | `test/units-and-days.test.ts`, there and back, and `e2e/flow.spec.ts` |
| R10 | Refuse to put two units on one axis without converting, and leave out a unit it doesn’t know or that contradicts its code, with a message | `test/units-and-days.test.ts`, `test/domain.test.ts` |
| R11 | Start the axis where the data needs it, and write its lowest and highest value on it. When all values are equal, leave room above and below | `test/chart.test.tsx`, both |
| R12 | Never join readings of different types or patients | `test/domain.test.ts` |
| R13 | Give each chart a table with the same readings, in the same order, and the gaps between them | `test/chart.test.tsx` compares both, `e2e/flow.spec.ts` |
| R14 | Give each chart a text: number of readings and gaps above it, and under it first, last, lowest, highest, ranges and what was left out | `test/words.test.ts` |
| R15 | Move from reading to reading with one slider under the chart, the browser’s own. Its value in words names the reading: “March 4, 128 over 82 mmHg”. The drawing itself is hidden from screen readers | Browser test `e2e/flow.spec.ts` for the words and the keyboard. Nobody has listened to it with a screen reader yet |
| R16 | Never use color alone: outside a range also means another shape and a word. When a word has no room, a sentence under the chart says what the marks mean | `test/chart.test.tsx`, and by eye in gray |
| R17 | Keep lines and marks at 3 to 1 or more against what is behind them, and all words at 4.5 to 1, also on the axis. Light, dark and high contrast | Browser test `e2e/drawing.spec.ts` measures the colors of three charts |
| R18 | Show the same readings in the dense and the plain view. Only words and size differ | `test/chart.test.tsx`, `e2e/flow.spec.ts` |
| R19 | Say nothing about cause, treatment or what to do | `test/words.test.ts` and `e2e/flow.spec.ts` look for a list of words, and a review by eye |
| R20 | Pass automated WCAG 2.2 AA checks in every view, and fit five widths from 320 to 1440 px. No word in a drawing covers a reading or another word | Browser tests `e2e/quality.spec.ts` with axe, `e2e/drawing.spec.ts` for the words |
| R21 | Answer an address with an unknown series, unit or view with a page that says so and a way back | `test/words.test.ts`, `e2e/flow.spec.ts` |
| R22 | Count days in UTC, so a gap is the same everywhere. Show both readings when two have the same time, and don’t suggest which came first | `test/units-and-days.test.ts` in three time zones, `test/chart.test.tsx` |

## 3. The series

| Series | Code (LOINC) | Longest gap that still gets a line | What makes it interesting |
|---|---|---|---|
| Blood pressure | 85354-9, with 8480-6 and 8462-4 | 45 days | Two numbers in one reading, and none in April and May |
| Heart rate | 8867-4 | 45 days | One reading that was entered in error |
| Oxygen saturation | 2708-6, with 59408-5 as a second code | 45 days | Nearly all values equal, so the axis matters. Two readings at the same time |
| Glucose | 2345-7 in mg/dL, 14749-6 in mmol/L | 120 days | Two units with a code for each, a changed range, one “under 40”, one value that isn’t final |
| Body weight | 29463-7 | 120 days | Two units, only four readings in a year |

The gap lengths are choices for this demo and not a medical rule. They’re written in one place and shown under the chart.

**How the codes were checked, on December 31, 2026:** loinc.org doesn’t let a program read its pages, so two other public sources were used. The [vital signs page of FHIR R4](https://hl7.org/fhir/R4/observation-vitalsigns.html) has 85354-9, 8480-6, 8462-4, 8867-4, 2708-6, 59408-5 and 29463-7 with these meanings and units. The [Clinical Tables of the National Library of Medicine](https://clinicaltables.nlm.nih.gov/) have 85354-9, 2708-6, 59408-5, 2345-7 (glucose as mass in serum or plasma) and 14749-6 (glucose as moles in serum or plasma). Not checked: whether LOINC still lists each of them as active.

## 4. Units

| From, to | Factor | Source |
|---|---|---|
| Glucose, mg/dL to mmol/L | Divide by 18.0156 | The molar mass of glucose, 180.156 g/mol |
| Weight, lb to kg | Multiply by 0.45359237 | The legal definition of the pound |

Rounded for the screen only. The table also shows each value as it was recorded.

## 5. Data

Made-up FHIR R4 Observations for one invented person, written by hand, because each series has to show one certain problem. Ranges are part of the made-up records and are marked “example range”.

## 6. Tests

| Layer | Tool | Covers |
|---|---|---|
| Rules | Vitest | Gaps, ranges, units, days, scale, text, and what is in the drawing |
| Whole tasks | Playwright | Switch view and unit, open the table, move with the keyboard, point at the chart, open a wrong address |
| Accessibility | Playwright with axe | Each view, light and dark, five widths |
| Color and place | Playwright, `e2e/drawing.spec.ts` | Takes the lines and words away, photographs what is behind them, and compares each color with those pixels. Looks for words that cover something, also with letters twice as large |
| By eye | Pictures, light, dark and gray, on a phone and a laptop | What a script can’t see |

Each guard in the rules was taken out once to see its test fail. What went wrong on the way is in [Defects](defects.md).

## 7. What a real version would need

- A test with clinicians: do they read the gap as a gap?
- A test with patients, and with people who use a screen reader.
- Ranges and gap lengths from the people who are responsible for them.
- Days in the time zone of the patient. Here a reading late in the evening can count for the next day.
- Ranges on a blood pressure. Here the text says that the record has one, and nothing is drawn.
- Blood pressures that come as two separate records. Here only the pair is read.
