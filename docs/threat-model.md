# Threat model: Vitals and Labs Charts

Status: built, version 0.1.0. December 31, 2026. Scope: a static page with made-up records. This is not a claim of security, compliance or certification. It’s short because little crosses a line.

## What needs protecting

The reader’s picture of what was measured. That is a question of honesty more than of attackers.

## Threats

“How bad, how likely” is a judgment, not a measurement. It’s made for a version with real readings.

| ID | Flow | What could go wrong | Kind | How bad, how likely | Control | Tested by | What remains |
|---|---|---|---|---|---|---|---|
| T1 | F3 | A line suggests readings that don’t exist | A confident wrong answer | High, likely | A gap is its own piece in the list, and the only code that joins readings accepts a line piece and nothing else | R1, R2, R3 | A gap that is just short enough still gets a line |
| T2 | F1 | A unit is mixed up, and a normal value looks dangerous | Tampering | High, possible | One factor for each pair, one unit on an axis. Unknown units are left out, and so is a unit that contradicts its code | R9, R10 | A record that has the wrong unit on it |
| T3 | F3 | A range from somewhere else makes a value look normal | A confident wrong answer | High, possible | Only the range on the record is drawn, and only as far as the last reading that has it. One that can’t be read isn’t guessed, and the text says so | R6, R7 | A wrong range on the record |
| T4 | F1 | Readings of two people are joined | Tampering | High, unlikely | A series refuses a second patient | R12 | Records that were mixed up before |
| T5 | F2 | A link holds code or a series that doesn’t exist | Tampering | Low, possible | Only known words from the address are used, and none of it is written on the page | R21 | Nothing known |
| T6 | F3 | Someone who can’t see the chart gets less | Exclusion | High, likely in most charts | Table and text from the same list | R13, R14, R15 | No person with a screen reader has tried it |

## Did we do a good enough job?

For made-up records, mostly. T2 to T5 are rules, each has a test, and each test was seen to fail once without its rule. An AI review then showed that the tests watched the rules and not the finished page: seven faults in the drawing, the table and the words above the chart went through. Tests that read the page catch them now. T1 is only half answered: no line goes through a gap, but whether people read the gap as “not measured” or as a fault of the page is a question for people, and nobody has been asked. T6 is open in the same way: table, text and slider are there, and nobody with a screen reader has tried them.

Do it again when a chart gets real or live readings. Then the way from the record to the page becomes the largest risk, and here there is none.
