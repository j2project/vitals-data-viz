# Design decisions: Vitals and Labs Charts

Choices about the charts, version 0.1.0, December 31, 2026. Number 2 changed while it was built, 8 to 13 came from looking at the first pictures, and 14 from the first review. Choices about how it’s built are in the [decision records](adr/README.md).

| # | Decision | Turned down | Why | What it gives up |
|---|---|---|---|---|
| 1 | Chart and table are two tabs of the same size | A small “view as table” link | The table is for everybody, not a side door | One more choice on the screen |
| 2 | One sentence stands above the chart: how many readings, from when to when, and when there are none. The rest of the text is under the chart | All of it above, as planned first. Or only for screen readers | People who hurry read one sentence. With all of the text above, the glucose chart left the first screen of a laptop | Lowest, highest and ranges need a look further down |
| 3 | A value outside the range gets another shape and the word “above” or “below” | Red | About 1 in 12 men sees red and green differently, and red says “danger”, which we don’t know | Less striking |
| 4 | Both views show the same readings | A shorter list for patients | Leaving things out for patients would be a decision about them, without them | The plain view is longer than people expect |
| 5 | The axis doesn’t have to start at zero, and says so | Always zero | Oxygen saturation from 0 to 100 is a flat line | Small changes look larger. The lowest value stands on the axis |
| 6 | No arrow for the trend | “Improving”, “getting worse” | Better for whom? The chart doesn’t know | A slower first look |
| 7 | One slider under the chart, the browser’s own | Arrow keys inside the drawing | Phones, keyboards and screen readers know a slider already. Our own keys would have to be learned | A slider looks like something that changes a value. Its label says “Go through the readings” |
| 8 | Words stand beside the marks. There is no legend | A legend with five marks | Nobody has to look back and forth | Finding a free place for each word took more code than the axis. On a small screen a sentence under the chart takes over |
| 9 | A gap is a window cut into the chart. Even the lines of the axis stop | Stripes, or a gray area behind a dashed line | Stripes look like something. Here is nothing, and the words say so | On a phone the words are turned by a quarter |
| 10 | Two readings of one time are both joined to their neighbors and never to each other. When one record of a day has only the date, that holds for the whole day | One line through both, or a date without a time drawn as midnight | A line between them would say which came first. Nobody knows | A small fork in the line. On such a day an order that is known between two others gets lost too |
| 11 | Teal is a reading, amber is “not final”, and dark is what stands out. No red | A color for each series | The same meaning as in the other apps of this family | All five charts look alike |
| 12 | Pointing at the chart chooses the nearest reading | Only the slider | It’s what people try first with a mouse or a finger | Two ways to do one thing. The slider reaches everything, so nobody needs the other one |
| 13 | A mark is drawn at the value and the lines go straight from one to the next | A smooth curve | A curve goes through values that nobody measured | Looks less soft |
| 14 | The break at “under 40” says “not joined” beside the mark, and the text under the chart says why the line stops | A sign in the empty space between the two lines, or a line down to the mark | A sign up there would look like something measured, and a line down looks like the one that shows the chosen reading | On a phone there is only room for the text under the chart |
