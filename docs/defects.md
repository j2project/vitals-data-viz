# Defects

What was wrong while version 0.1.0 was built, how it was found, and the test that would catch it now. A defect is listed when it was in code that already passed its tests, or when a check stopped it.

**Open:** none that is serious. D7 has no test, only a pair of eyes.

| # | What was wrong | Found by | How bad | Fix | Test that catches it now |
|---|---|---|---|---|---|
| D1 | Two oxygen readings of the same time were joined by a line from one to the other. That line said which came first, and nobody knows | Looking at the pictures | Medium | Both are joined to their neighbors, and never to each other | `R22 shows two readings of one time …` in `test/chart.test.tsx` |
| D2 | When a record had a range that couldn’t be read, the text said “No range on the record” | Known-defects list B1 | Medium | The text and the table say that there is a range that can’t be drawn | `R6 says when there is no range …` in `test/words.test.ts` |
| D3 | Nine of 80 guards could be taken out and no test noticed. One of them keeps the range from being drawn through a gap | Known-defects list E1: each guard taken out once | Medium | Tests that fail without the guard, for all nine | `R7 makes a step …`, `R20 puts no word on a reading …` and `R11 says when the axis …` in `test/chart.test.tsx`, `R17 …` in `e2e/drawing.spec.ts` |
| D4 | White rings around all marks made a tight line look dashed. In this family of apps, dashed means that only the AI stands behind it | Looking at the pictures | Medium | Only special marks have a ring | `puts a ring only around special marks …` in `test/chart.test.tsx` |
| D5 | All of the text stood above the chart, and the glucose chart left the first screen of a laptop | Looking at the pictures | Small | One sentence above, the rest under the chart | `each chart is on the first screen …` in `e2e/flow.spec.ts` |
| D6 | On a tablet the words in a gap were turned by a quarter, although there was room for them in four short lines | Looking at the pictures | Small | A third way to set the words | `R1 stacks or turns the words …` in `test/chart.test.tsx` |
| D7 | At 320 px two marks near each other both had “above the range” beside them, one over the other. It wasn’t clear which belonged to which | Looking at the pictures | Small | The short wording “above” comes first when the long one can’t stand in the middle | None. The tests see words that cover something, not words that could belong to two marks |
| D8 | “2 at the same time” had no place and was missing, because only one of the two marks was looked at | A unit test | Small | The word gets its place from all marks of that time | `R22 shows two readings of one time …` in `test/chart.test.tsx` |
| D9 | The axis of the weight said “84.0”, as if somebody had measured that exactly | Looking at the pictures | Small | Whole numbers stay whole when all steps are | `writes whole numbers as whole numbers` in `test/chart.test.tsx` |
| D10 | The value over the chart had one size in both views, because two style rules had been mixed up | Reading the code a second time | Small | A rule of its own for the plain view | `R18 the plain view has other words …` in `e2e/flow.spec.ts` |
| D11 | In high contrast mode the ring around a chosen reading ran over the edge of the gap beside it | A browser test, after it was changed to white on black | Small | More room between the mark and the gap | `R17 … high contrast` in `e2e/drawing.spec.ts` |
