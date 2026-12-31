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
| R1 | Break the line when two readings are further apart than the series allows, and write “No readings” with the dates in the gap. When a record from those days was left out, write “No usable readings”. If the words don’t fit, they stand right under the chart | `test/domain.test.ts`, `test/chart.test.tsx`, `test/untidy.test.tsx`, and on the drawn page `e2e/flow.spec.ts` and `e2e/reading.spec.ts` |
| R2 | Draw a single reading as a point, never as a line | `test/domain.test.ts`, `test/chart.test.tsx` |
| R3 | Show a value such as “under 40” as an open mark with its words, not joined to the line, and no line passes it. Say under the chart that this is why the line stops, and beside the mark when there is room | `test/domain.test.ts`, `test/chart.test.tsx`, `test/untidy.test.tsx`, `e2e/reading.spec.ts` |
| R4 | Leave out records with the status entered in error, cancelled, registered or unknown, or without an ID, a code, a person, a value or a whole date. Name each one with its date and the reason | `test/domain.test.ts`, `test/words.test.ts`, `test/untidy.test.tsx` |
| R5 | Show a preliminary result with its own mark and the words “not final” | `test/domain.test.ts`, `test/chart.test.tsx`, `e2e/reading.spec.ts` |
| R6 | Draw a range only if the record brings one, and only as far as the last reading that has it. Without it, say “No range on the record”. If the record has one that can’t be drawn, say that. If nobody can tell whether a value such as “under 40” is inside, say that too | `test/domain.test.ts`, `test/chart.test.tsx`, `test/words.test.ts`, `test/untidy.test.tsx` |
| R7 | Follow a range that changes in the middle of a series, and carry none across a gap | `test/domain.test.ts`, `test/chart.test.tsx`, `e2e/reading.spec.ts` |
| R8 | Draw both blood pressure numbers from their codes, and join the two of one reading | `test/domain.test.ts`, `test/chart.test.tsx` |
| R9 | Convert a unit with one written factor for each pair, and always show the unit. Compare values that aren’t rounded, and show enough decimals that a number and the words beside it agree | `test/units-and-days.test.ts`, there and back, `test/untidy.test.tsx`, and `e2e/flow.spec.ts` |
| R10 | Refuse to put two units on one axis without converting, and leave out a unit it doesn’t know or that contradicts its code, with a message | `test/units-and-days.test.ts`, `test/domain.test.ts` |
| R11 | Start the axis where the data needs it, and write its lowest and highest value on it. When all values are equal, leave room above and below. Each mark stands at its value and its day | `test/chart.test.tsx`, and `e2e/reading.spec.ts` against the numbers and months printed on the page |
| R12 | Never join readings of different types or patients | `test/domain.test.ts` |
| R13 | Give each chart a table with the same readings, in the same order, and the gaps between them | `test/chart.test.tsx` compares both, `e2e/flow.spec.ts`, and `e2e/reading.spec.ts` against the records |
| R14 | Give each chart a text: number of readings and gaps above it, and under it first, last, lowest, highest, ranges and what was left out | `test/words.test.ts`, `test/untidy.test.tsx` |
| R15 | Move from reading to reading with one slider under the chart, the browser’s own. Its value in words names the reading: “March 4, 128 over 82 mmHg”, and a gap beside it: “after 62 days without a reading”. The drawing itself is hidden from screen readers | `test/untidy.test.tsx` for the gap, and the browser test `e2e/flow.spec.ts` for the words and the keyboard. Nobody has listened to it with a screen reader yet |
| R16 | Never use color alone: outside a range also means another shape and a word. What has no room in the drawing is said in a sentence right under it: what the marks mean, the names of the lines, the range and the gap | `test/chart.test.tsx`, `test/untidy.test.tsx`, `e2e/reading.spec.ts`, `e2e/drawing.spec.ts`, and by eye in gray |
| R17 | Keep lines and marks at 3 to 1 or more against what is behind them, and all words at 4.5 to 1, also on the axis. Light, dark and high contrast | Browser test `e2e/drawing.spec.ts` measures the colors of three charts |
| R18 | Show the same readings in the dense and the plain view. Only words and size differ | `test/chart.test.tsx`, `e2e/flow.spec.ts` |
| R19 | Say nothing about cause, treatment or what to do | `test/words.test.ts` and `e2e/flow.spec.ts` look for a list of words, and a review by eye |
| R20 | Pass automated WCAG 2.2 AA checks in every view, and fit five widths from 320 to 1440 px. No word in a drawing covers a reading or another word. With letters twice as large, that holds at 320, 390 and 1280 px, and the page doesn’t scroll sideways | Browser tests `e2e/quality.spec.ts` with axe, `e2e/drawing.spec.ts` for the words and the large letters |
| R21 | Answer an address with an unknown series, unit or view with a page that says so and a way back | `test/words.test.ts`, `e2e/flow.spec.ts` |
| R22 | Count days in UTC, so a gap is the same everywhere. Suggest no order that nobody knows: readings of one time are all shown, joined to their neighbors, and never to each other. When one record of a day has only the date, that holds for every reading of that day, and they are “on the same day” | `test/units-and-days.test.ts` in three time zones, `test/chart.test.tsx`, `test/untidy.test.tsx` |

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
| Reading the page | Playwright, `e2e/reading.spec.ts` | Each mark against the numbers and months printed on the axes, its filling from the pixels, gaps and ranges, and date, value and flags in the table and above the chart. What should be there comes from the records and not from the app’s rules |
| Accessibility | Playwright with axe | Each view, light and dark, five widths |
| Color and place | Playwright, `e2e/drawing.spec.ts` | Takes the lines and words away, photographs what is behind them, and compares each color with those pixels. Looks for words that cover something or are missing, also with letters twice as large |
| By eye | Pictures, light, dark and gray, on a phone and a laptop | What a script can’t see |

Each guard in the rules was taken out once to see its test fail. An independent AI review then put seven faults into the drawing, the table and the words above the chart, and no test noticed. The tests that read the page came from that. Each of the seven was put in again, one at a time, and is caught now. What went wrong on the way is in [Defects](defects.md).

## 7. What a real version would need

- A test with clinicians: do they read the gap as a gap?
- A test with patients, and with people who use a screen reader.
- Ranges and gap lengths from the people who are responsible for them.
- Days in the time zone of the patient. Here a reading late in the evening can count for the next day.
- Ranges on a blood pressure. Here the text says that the record has one, and nothing is drawn.
- Blood pressures that come as two separate records. Here only the pair is read.
- A question when a date is in the future. Here a wrong year makes a long gap and nobody is told.
- A rule for two records with one ID, when both could be used. Here the first one counts, and the text names the second.
