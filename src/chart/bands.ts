/** Where a range from the record holds. */
import { groupsIn, sameRange } from '../domain';
import type { Group, Piece, Range } from '../domain';
import type { Unit } from '../units';

export interface Band {
  readonly range: Range;
  readonly from: string;
  readonly to: string;
}

/** The different ranges of one group. Mostly one or none. */
const rangesIn = (g: Group | undefined, unit: Unit): readonly Range[] =>
  (g?.readings ?? [])
    .flatMap((r) => r.range ?? [])
    .filter((r, i, all) => all.findIndex((o) => sameRange(o, r, unit)) === i);

/**
 * A range goes on from its reading to the next one, as long as that one has a range too. A new range makes a step.
 * Before a reading without a range it ends at the last one that has it, and it never crosses a gap.
 */
export function bandsOf(pieces: readonly Piece[], unit: Unit): readonly Band[] {
  const stretches: Group[][] = [[]];
  for (const p of pieces) {
    if (p.kind === 'gap') stretches.push([]);
    else stretches.at(-1)?.push(...groupsIn(p));
  }
  return stretches.flatMap((stretch) => {
    const bands: Band[] = [];
    stretch.forEach((g, i) => {
      const next = stretch[i + 1],
        ranges = rangesIn(g, unit),
        // With two ranges at one time nobody knows which one goes on.
        goesOn = ranges.length === 1 && rangesIn(next, unit).length === 1,
        to = next && goesOn ? next.time : g.time;
      for (const range of ranges) {
        const open = bands.at(-1);
        if (open?.to === g.time && sameRange(open.range, range, unit))
          bands[bands.length - 1] = { ...open, to };
        else bands.push({ range, from: g.time, to });
      }
    });
    return bands;
  });
}
