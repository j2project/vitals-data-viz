# 0003: Ranges come from the record or not at all

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
A band for “normal” helps to read a chart. Normal depends on the lab, the method, the age and more.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| Only the range on the record | The lab that measured is responsible for it | No band for many series, such as weight and blood pressure |
| A built-in table of ranges | A band everywhere | We would be giving medical information without the knowledge |
| The user types one in | Flexible | One more thing to explain, and a new source of mistakes |

## Decision
Only the range on the record. Without one, the text under the chart says “No range on the record”.

## What follows
- A range can change in the middle of a series, for example with a new lab. Then the band has a step.
- When the next reading has no range, the band ends at the last one that has it. Otherwise a reading would lie in a range that isn’t its own.
- “Under 40” with a range of 30 to 100 can be inside or below. The text says that nobody can tell.

## When to look again
When somebody with clinical responsibility brings ranges and signs for them.
