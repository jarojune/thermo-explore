/**
 * Energy flow (Sankey) diagram for one cycle (curriculum 2.7): bands whose widths are the
 * energies, flowing from the inputs on the left through the device to the outputs on the
 * right. An engine turns Q_h into W and Q_c; a refrigerator takes W and Q_c and dumps Q_h.
 * The first law is visible as the two sides having the same total width.
 */

import { formatNumber } from '../format';
import { px } from '../plot/Plot';

export interface SankeyFlow {
  label: string;
  /** Energy, J (non-negative). */
  value: number;
  /** CSS modifier: heat, work, cold or loss. */
  kind: 'heat' | 'work' | 'cold' | 'loss';
}

export interface EnergySankeyProps {
  inputs: SankeyFlow[];
  outputs: SankeyFlow[];
  /** Label on the central box. */
  device: string;
  title?: string;
  /** Format an energy for labels (default: J with 3 significant figures). */
  format?: (joules: number) => string;
}

/** Render "Q_h" with a real subscript. */
function Label({ text }: { text: string }) {
  const parts = text.split(/_(\w)/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <tspan key={i} baselineShift="sub" fontSize="0.75em">
            {part}
          </tspan>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Screen readers get "Q h" rather than "Q underscore h". */
const spoken = (text: string) => text.replace(/_(\w)/g, ' $1');

const W = 520;
const H = 200;
const NODE_X = 230;
const NODE_W = 60;
const MAX_BAND = 120;
const GAP = 14;

export function EnergySankey({
  inputs,
  outputs,
  device,
  title = 'Energy flow',
  format = (j) => `${formatNumber(j, 4)} J`,
}: EnergySankeyProps) {
  const sumIn = inputs.reduce((s, f) => s + Math.max(0, f.value), 0);
  const sumOut = outputs.reduce((s, f) => s + Math.max(0, f.value), 0);
  const total = Math.max(sumIn, sumOut, 1e-300);
  const k = MAX_BAND / total;
  const nodeH = px(Math.max(sumIn, sumOut) * k);
  const nodeTop = px((H - nodeH) / 2);

  /** Stack bands vertically with gaps, centred on the node. */
  const layout = (flows: SankeyFlow[]) => {
    const widths = flows.map((f) => px(Math.max(0, f.value) * k));
    const span = widths.reduce((s, w) => s + w, 0) + GAP * (flows.length - 1);
    let y = (H - span) / 2;
    let yNode = nodeTop;
    return flows.map((f, i) => {
      const w = widths[i]!;
      const band = { flow: f, w, yEnd: px(y), yNode: px(yNode) };
      y += w + GAP;
      yNode += w;
      return band;
    });
  };
  const left = layout(inputs);
  const right = layout(outputs);

  const ribbon = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    const mx = (x0 + x1) / 2;
    [y0, y1, w] = [px(y0), px(y1), px(w)];
    return `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1} L${x1},${y1 + w} C${mx},${y1 + w} ${mx},${y0 + w} ${x0},${y0 + w} Z`;
  };
  const describe = (fs: SankeyFlow[]) =>
    fs.map((f) => `${spoken(f.label)} ${format(f.value)}`).join(', ');

  return (
    <figure className="sankey" data-testid="sankey">
      <figcaption className="gauge__label">{title}</figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${title}. In: ${describe(inputs)}. Out: ${describe(outputs)}.`}
      >
        {left.map(({ flow, w, yEnd, yNode }) => (
          <g key={`in-${flow.label}`} className={`sankey__flow sankey__${flow.kind}`}>
            <path d={ribbon(110, yEnd, NODE_X, yNode, w)} />
            <text x={104} y={px(yEnd + w / 2)} dy="0.32em" textAnchor="end">
              <Label text={flow.label} />
            </text>
            <text
              className="sankey__value"
              x={104}
              y={px(yEnd + w / 2 + 17)}
              dy="0.32em"
              textAnchor="end"
            >
              {format(flow.value)}
            </text>
          </g>
        ))}
        {right.map(({ flow, w, yEnd, yNode }) => (
          <g key={`out-${flow.label}`} className={`sankey__flow sankey__${flow.kind}`}>
            <path d={ribbon(NODE_X + NODE_W, yNode, W - 110, yEnd, w)} />
            <text x={W - 104} y={px(yEnd + w / 2)} dy="0.32em">
              <Label text={flow.label} />
            </text>
            <text className="sankey__value" x={W - 104} y={px(yEnd + w / 2 + 17)} dy="0.32em">
              {format(flow.value)}
            </text>
          </g>
        ))}
        <rect
          className="sankey__node"
          x={NODE_X}
          y={nodeTop}
          width={NODE_W}
          height={Math.max(nodeH, 2)}
          rx={3}
        />
        <text
          className="sankey__device"
          x={NODE_X + NODE_W / 2}
          y={Math.max(nodeTop - 6, 10)}
          textAnchor="middle"
        >
          {device}
        </text>
      </svg>
    </figure>
  );
}
