import { clockWords, dayWords } from '../dates';
import { readingsOf } from '../domain';
import type { Piece, Reading, Series } from '../domain';
import {
  NO_READINGS,
  flagWords,
  gapDates,
  gapLength,
  rangeWords,
  valueWords,
  withUnit,
} from '../words';
import type { Unit } from '../units';
import type { View } from '../words';
import './table.css';

interface TableProps {
  series: Series;
  view: View;
  caption: string;
}

function rangeCell({ range, rangeUnread }: Reading, unit: Unit, view: View) {
  if (range) return withUnit(rangeWords(range, unit), unit, view);
  return rangeUnread ? 'can’t be drawn' : 'none';
}

function Row({
  r,
  unit,
  view,
  ranged,
}: { r: Reading; ranged: boolean } & Pick<Series, 'unit'> & Pick<TableProps, 'view'>) {
  const clock = clockWords(r.time);
  return (
    <tr data-record={r.record}>
      <th scope="row">
        {dayWords(r.time, { year: true })}
        {clock && <small>{clock}</small>}
      </th>
      <td>
        <strong>{withUnit(valueWords(r, unit, view), unit, view)}</strong>
        {flagWords(r).map((f) => (
          <small key={f} className="table__flag">
            {f}
          </small>
        ))}
      </td>
      {ranged && <td>{rangeCell(r, unit, view)}</td>}
      <td>
        {r.recorded}
        <small>{r.record}</small>
      </td>
    </tr>
  );
}

const keyOf = (p: Piece) => {
  if (p.kind === 'gap') return p.from;
  return p.kind === 'line' ? p.readings[0].record : p.reading.record;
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
            <strong>{NO_READINGS}</strong> {gapDates(p, { year: true })}, {gapLength(p)}
          </td>
        </tr>
      );
    const readings = p.kind === 'line' ? p.readings : [p.reading];
    return readings.map((r) => (
      <Row key={r.record} r={r} unit={series.unit} view={view} ranged={ranged} />
    ));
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
