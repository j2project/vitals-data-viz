import { Fragment } from 'react';
import { clockWords, dayWords } from '../dates';
import { groupsIn, readingsOf } from '../domain';
import type { Piece, Reading, Series } from '../domain';
import { flagWords, gapDates, gapLength, gapTitle, rangeCell, valueAndUnit } from '../words/parts';
import type { View } from '../words/parts';
import './table.css';

interface TableProps {
  series: Series;
  view: View;
  caption: string;
}

/** A real space stands before each small text. A margin alone would run them together when they’re copied or read aloud. */
function Row({
  r,
  series,
  view,
  ranged,
}: { r: Reading; ranged: boolean } & Pick<TableProps, 'series' | 'view'>) {
  const clock = clockWords(r.time);
  return (
    <tr data-record={r.record}>
      <th scope="row">
        {dayWords(r.time, { year: true })}
        {clock && ' '}
        {clock && <small>{clock}</small>}
      </th>
      <td>
        <strong>{valueAndUnit(r, series, view)}</strong>
        {flagWords(r).map((f) => (
          <Fragment key={f}>
            {' '}
            <small className="table__flag">{f}</small>
          </Fragment>
        ))}
      </td>
      {ranged && <td data-label="Example range">{rangeCell(r, series, view)}</td>}
      <td data-label="On the record">
        {r.recorded} <small>{r.record}</small>
      </td>
    </tr>
  );
}

const keyOf = (p: Piece) => {
  if (p.kind === 'gap') return p.from;
  return (p.kind === 'line' ? p.groups[0] : p.group).readings[0].record;
};

/** The same list as the chart, in the same order, with the gaps between the readings. */
export function Table({ series, view, caption }: TableProps) {
  // Without a range on any record there is no column for it. The text above says so.
  const ranged = readingsOf(series).some((r) => r.range ?? r.rangeUnread);
  const rows = (p: Piece) => {
    if (p.kind === 'gap')
      return (
        <tr key={keyOf(p)} className="table__gap" data-gap>
          <td colSpan={ranged ? 4 : 3}>
            <strong>{gapTitle(p)}</strong> {gapDates(p, { year: true })}, {gapLength(p)}
          </td>
        </tr>
      );
    return groupsIn(p)
      .flatMap((g) => g.readings)
      .map((r) => <Row key={r.record} r={r} series={series} view={view} ranged={ranged} />);
  };
  return (
    <table className="table" data-view={view}>
      <caption className="vh">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Value</th>
          {ranged && <th scope="col">Example range</th>}
          <th scope="col">On the record</th>
        </tr>
      </thead>
      <tbody>{series.pieces.map(rows)}</tbody>
    </table>
  );
}
