/** The parts of the drawing. Shape and filling carry the meaning, so it reads without color. */
import type { Drawing, Mark } from './layout';
import type { Label } from './labels';

const SHAPES: Record<Mark['shape'], (r: number) => { whole: string; half: string }> = {
  circle: (r) => ({
    whole: `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`,
    half: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}Z`,
  }),
  // A little larger, so both shapes weigh the same to the eye.
  diamond: (r) => {
    const d = r * 1.45;
    return { whole: `M0 ${-d}L${d} 0L0 ${d}L${-d} 0Z`, half: `M0 ${-d}L${d} 0L0 ${d}Z` };
  },
};

function MarkDrawing({ mark, r }: { mark: Mark; r: number }) {
  const { whole, half } = SHAPES[mark.shape](r);
  return (
    <g
      className="c-reading"
      data-record={mark.reading.record}
      data-shape={mark.shape}
      data-fill={mark.fill}
    >
      {mark.ys.map((y, i) => (
        <g key={i} transform={`translate(${mark.x} ${y})`}>
          {/* A dot in the color of its line needs no ring. With one, a tight line looked dashed. */}
          {(mark.fill !== 'full' || mark.shape !== 'circle') && (
            <path className="c-ring" d={whole} />
          )}
          <path className="c-mark" d={whole} />
          {mark.fill === 'half' && <path className="c-half" d={half} />}
          {mark.fill === 'dot' && <circle className="c-half" r={r * 0.4} />}
        </g>
      ))}
    </g>
  );
}

/** Centered in its box, so an estimate that is a little wide doesn’t show. */
const Word = ({ label, name = '' }: { label: Label; name?: string }) => (
  <text
    className={`c-word ${name}`}
    x={label.box.x + label.box.w / 2}
    y={label.box.y + label.box.h * 0.74}
  >
    {label.text}
  </text>
);

function GapDrawing({ box, words, text }: Drawing['gaps'][number] & { text: number }) {
  const lines = words?.lines ?? [],
    how = words?.how;
  return (
    <g className="c-gap" data-gap data-how={how}>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="8" />
      <g
        transform={`translate(${box.x + box.w / 2} ${box.y + box.h / 2})${how === 'turned' ? ' rotate(-90)' : ''}`}
      >
        {lines.map((line, i) => (
          <text
            key={line}
            className={i === 0 ? 'c-gap__title' : 'c-gap__dates'}
            y={(i - (lines.length - 1) / 2) * text * (how === 'wide' ? 1.6 : 1.35) + text * 0.36}
          >
            {line}
          </text>
        ))}
      </g>
    </g>
  );
}

/** What lies under the readings: the axis, the range and the gaps. */
export function Ground({ d, unit }: { d: Drawing; unit: string }) {
  const { plot, text, floor } = d,
    right = plot.x + plot.w;
  return (
    <>
      <text className="c-unit" x="0" y={text}>
        {unit}
      </text>
      {d.steps.map((s) => (
        <g key={s.words}>
          <line className="c-grid" x1={plot.x} x2={right} y1={s.y} y2={s.y} />
          <text className="c-step" x={plot.x - text * 0.6} y={s.y + text * 0.35}>
            {s.words}
          </text>
        </g>
      ))}
      {d.bands.map((b) => (
        <g key={`${b.x} ${b.top}`} className="c-band">
          <rect x={b.x} y={b.top} width={b.w} height={b.bottom - b.top} />
          {b.edges.map((y) => (
            <line key={y} x1={b.x} x2={b.x + b.w} y1={y} y2={y} />
          ))}
        </g>
      ))}
      <line className="c-floor" x1={plot.x} x2={right} y1={floor} y2={floor} />
      {d.months.map((m) => (
        <g key={m.x}>
          <text className="c-month" x={m.x} y={floor + text * 1.4}>
            {m.words}
          </text>
          {m.year && (
            <text className="c-month" x={m.x} y={floor + text * 2.7}>
              {m.year}
            </text>
          )}
        </g>
      ))}
      {d.gaps.map((g) => (
        <GapDrawing key={g.gap.from} {...g} text={text} />
      ))}
    </>
  );
}

/** The readings, the lines that a piece allows, and the words beside them. */
export function Readings({ d }: { d: Drawing }) {
  return (
    <>
      {d.marks.map(
        ({ x, ys: [top, bottom], reading }) =>
          top !== undefined &&
          bottom !== undefined && (
            <line key={reading.record} className="c-stem" x1={x} x2={x} y1={top} y2={bottom} />
          ),
      )}
      {d.paths.map(({ part, joints }) => (
        <path
          key={`${part} ${joints[0]?.[0].x}`}
          className="c-line"
          d={joints.map(([a, b]) => `M${a.x} ${a.y}L${b.x} ${b.y}`).join('')}
        />
      ))}
      {d.ranges.map((l) => (
        <Word key={`${l.box.x} ${l.box.y}`} label={l} name="c-word--range" />
      ))}
      {d.names.map((l) => (
        <Word key={l.text} label={l} name="c-word--name" />
      ))}
      {d.marks.map((m) => (
        <MarkDrawing key={m.reading.record} mark={m} r={d.r} />
      ))}
      {d.labels.map((l) => (
        <Word key={`${l.box.x} ${l.box.y}`} label={l} />
      ))}
    </>
  );
}
