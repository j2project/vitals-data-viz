# Changelog

Notable changes to Vitals and Labs Charts. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-31

The first release: a proof of concept on made-up data.

### Added

- Five charts: blood pressure, heart rate, oxygen saturation, glucose and body weight.
- Lines that stop where nobody measured, with “No readings” and the dates in the gap.
- Marks of their own for “under 40”, for a value outside the range on the record, and for a result that isn’t final.
- Ranges only from the record. When a range changes, the band has a step, and it ends at the last reading that has one.
- A sentence under the chart for everything that has no room in it.
- Records that can’t be used are left out, each named with its date and the reason. A gap with such a record says “No usable readings”.
- A table and a text for each chart, from the same list of readings.
- One slider to go from reading to reading, with the mouse, a finger or the keyboard.
- Glucose in mg/dL and mmol/L, weight in kg and lb.
- A dense view for clinicians and a plain one for patients, with the same readings.
- An address for each series, unit and view, and a page for addresses that aren’t known.

### Known limits

- One made-up person and 53 made-up records, written by hand. The ranges are examples.
- The number of days that counts as a gap is a choice for this demo, not a medical rule. It stands under each chart.
- Days are counted in UTC. A real version would use the time zone of the patient.
- A date in the future isn’t questioned. A wrong year on a record makes a long gap.
- It’s built for up to about 200 readings in a series. No zoom, no drag, no live values.
- A range on a blood pressure isn’t drawn. The text says when a record has one.
- No clinician, no patient and nobody with a screen reader has tried it yet. The automated accessibility checks pass, and that isn’t the same.
- Only Chrome has been tested, and no real phone.
- With the browser’s text at twice the size on a phone, the name of the app runs behind the two buttons in the header. The charts, the table and the text still fit. The header is a shared part, so it has to be fixed there.
