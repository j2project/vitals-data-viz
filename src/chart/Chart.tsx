import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { clockWords, dayWords } from '../dates';
import { readingsOf } from '../domain';
import type { Reading, Series } from '../domain';
import { flagWords, readingAloud, valueWords, withUnit } from '../words';
import type { View } from '../words';
import { Ground, Readings } from './Picture';
import { layout } from './layout';
import type { Mark } from './layout';
import './chart.css';

/** The real width and the reader’s own letter size. The words in the drawing follow both, and never shrink with it. */
function useSize() {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 720, rem: 1 });
  // Before the first paint, or the chart would show in a wrong size for a moment.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const width = Math.max(240, el.clientWidth),
        rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
      setSize((s) => (s.width === width && s.rem === rem ? s : { width, rem }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [box, size] as const;
}

/** The chosen reading, called out over its place in the chart. The slider says the same to a screen reader. */
function Callout({
  reading: r,
  x,
  width,
  series: { unit },
  view,
  flagged,
}: {
  reading: Reading;
  x: number;
  width: number;
  series: Series;
  view: View;
  /** Keeps a line free when any reading of the series needs one, so the chart never jumps. */
  flagged: boolean;
}) {
  const clock = clockWords(r.time);
  // A custom property isn’t part of React’s type for styles.
  const where = { '--x': `${x}px` } as CSSProperties;
  // Near an edge the words line up with the edge.
  const side = x < width * 0.12 ? 'left' : x > width * 0.88 ? 'right' : undefined;
  return (
    <div className="callout" data-side={side} aria-hidden="true" style={where}>
      <p className="callout__value">{withUnit(valueWords(r, unit, view), unit, view)}</p>
      <p className="callout__when">
        {dayWords(r.time, { year: true })}
        {clock && `, ${clock}`}
        <span className="callout__record">{r.record}</span>
      </p>
      {flagged && <p className="callout__flags">{flagWords(r).join(', ') || '\u00a0'}</p>}
    </div>
  );
}

/** The day decides. The height only decides between two readings of one time. */
function nearest(marks: readonly Mark[], x: number, y: number): number {
  const far = (m: Mark) =>
    Math.abs(m.x - x) * 1000 + Math.min(...m.ys.map((own) => Math.abs(own - y)));
  return marks.reduce((best, m, i) => {
    const now = marks[best];
    return now && far(now) <= far(m) ? best : i;
  }, 0);
}

/** Draws a series, with one slider to go from reading to reading. It draws what is in the list and nothing else. */
export function Chart({
  series,
  view,
  selected,
  onSelect,
}: {
  series: Series;
  view: View;
  /** Which reading, counted from 0 in the order of time. */
  selected: number;
  onSelect: (i: number) => void;
}) {
  const id = useId();
  const [box, { width, rem }] = useSize();
  const readings = readingsOf(series),
    d = layout(series, view, width, rem),
    mark = d?.marks[selected];
  const point = (e: PointerEvent<HTMLDivElement>) => {
    if (!d) return;
    const at = e.currentTarget.getBoundingClientRect(),
      i = nearest(d.marks, e.clientX - at.left, e.clientY - at.top);
    if (i !== selected) onSelect(i);
  };
  return (
    <div className="chart" data-view={view} ref={box}>
      {d && mark && (
        <>
          <Callout
            reading={mark.reading}
            x={mark.x}
            width={width}
            series={series}
            view={view}
            flagged={readings.some((r) => flagWords(r).length > 0)}
          />
          {/* A shortcut for a mouse or a finger. The slider below reaches every reading too. */}
          <div
            className="chart__drawing"
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse') point(e);
            }}
            onPointerUp={point}
          >
            <svg width={d.width} height={d.height} aria-hidden="true" focusable="false">
              <Ground d={d} unit={series.unit} />
              <line className="c-guide" x1={mark.x} x2={mark.x} y1="0" y2={d.floor} />
              <Readings d={d} />
              {mark.ys.map((y, i) => (
                <circle key={i} className="c-chosen" cx={mark.x} cy={y} r={d.r * 2.1} />
              ))}
            </svg>
          </div>
          {d.unsaid && (
            <p className="chart__key">
              Not every mark has room for its word. A diamond is outside the range on the record. A
              half-filled mark isn’t final. An open mark is only “under” or “over” a number.
            </p>
          )}
          {readings.length > 1 && (
            <div className="chart__slider">
              <label htmlFor={id}>Go through the readings</label>
              <span aria-hidden="true">
                {selected + 1} of {readings.length}
              </span>
              <input
                id={id}
                type="range"
                min={1}
                max={readings.length}
                value={selected + 1}
                aria-valuetext={readingAloud(readings, selected, series.unit)}
                onChange={(e) => onSelect(Number(e.target.value) - 1)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
