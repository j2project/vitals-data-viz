# 0001: Our own SVG, no chart library

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
There are good chart libraries. Five series with at most 200 readings need lines, marks, an axis and a band.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| Our own SVG in React | Full say over gaps, marks and keyboard. A few kB. Shows how charts work | Scales, axis steps and labels have to be written and tested |
| A React chart library | Fast start, many chart types | Around 100 kB or more. Gaps, open marks and keyboard have to be bent into it |
| Only the math parts of D3 | Tested scales and axis steps | Two or three packages for about 80 lines |

## Decision
Our own SVG. The unusual parts, gaps and open marks and the way from reading to reading, are the point of this repo.

## What follows
- The list of what it can’t do is part of the README.
- If the axis code grows over 150 lines, the math parts of D3 come in.
- After building it: the axis has about 60 lines. Finding a place for the words took more than that, and it’s the part to watch.

## When to look again
When somebody needs a second kind of chart.
