/**
 * Concept map: every concept as a node, arranged by unit (columns) in curriculum order, with
 * prerequisite arrows. Nodes link to their pages; concepts the reader has marked as
 * understood are filled in. A plain list of the same links follows for screen readers and
 * small screens.
 */

import { useUnderstood } from './Progress';

export interface ConceptNode {
  id: string;
  number: string;
  title: string;
  unit: number;
  href: string;
  status: 'draft' | 'published';
  prerequisites: string[];
}

const COL = 210;
const ROW = 64;
const W = 180;
const H = 46;

export function ConceptMap({
  nodes,
  unitTitles,
}: {
  nodes: ConceptNode[];
  unitTitles: Record<number, string>;
}) {
  const done = useUnderstood();
  const units = [...new Set(nodes.map((n) => n.unit))].sort((a, b) => a - b);
  const pos = new Map<string, { x: number; y: number }>();
  for (const [ci, u] of units.entries()) {
    nodes
      .filter((n) => n.unit === u)
      .sort((a, b) => Number(a.number.split('.')[1]) - Number(b.number.split('.')[1]))
      .forEach((n, ri) => pos.set(n.id, { x: 10 + ci * COL, y: 40 + ri * ROW }));
  }
  const rows = Math.max(...units.map((u) => nodes.filter((n) => n.unit === u).length));
  const width = units.length * COL;
  const height = 40 + rows * ROW;
  const edges = nodes.flatMap((n) =>
    n.prerequisites.filter((p) => pos.has(p)).map((p) => [p, n.id] as const),
  );

  return (
    <div className="concept-map">
      <div className="concept-map__scroll">
        <svg viewBox={`0 0 ${width} ${height}`} width={width} role="group" aria-label="Concept map">
          <defs>
            <marker
              id="cm-arrow"
              viewBox="0 0 10 10"
              refX={9}
              refY={5}
              markerWidth={7}
              markerHeight={7}
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" className="concept-map__arrowhead" />
            </marker>
          </defs>
          {units.map((u, ci) => (
            <text key={u} x={10 + ci * COL} y={20} className="concept-map__unit">
              Unit {u}: {unitTitles[u] ?? ''}
            </text>
          ))}
          {edges.map(([from, to]) => {
            const a = pos.get(from)!;
            const b = pos.get(to)!;
            const sameCol = a.x === b.x;
            const d = sameCol
              ? `M${a.x + 6},${a.y + H} C${a.x - 14},${a.y + H + 10} ${b.x - 14},${b.y - 10} ${b.x + 6},${b.y}`
              : `M${a.x + W},${a.y + H / 2} C${a.x + W + 20},${a.y + H / 2} ${b.x - 20},${b.y + H / 2} ${b.x},${b.y + H / 2}`;
            return (
              <path
                key={`${from}-${to}`}
                d={d}
                className="concept-map__edge"
                markerEnd="url(#cm-arrow)"
              />
            );
          })}
          {nodes.map((n) => {
            const p = pos.get(n.id)!;
            const isDone = done.includes(n.id);
            return (
              // The link's name is its visible text (number, ✓ when understood, title), so speech
              // input users can say what they see.
              <a key={n.id} href={n.href}>
                <g
                  className={`concept-map__node ${isDone ? 'is-done' : ''} ${n.status === 'draft' ? 'is-draft' : ''}`}
                  data-concept={n.id}
                >
                  <rect x={p.x} y={p.y} width={W} height={H} rx={8} />
                  <text x={p.x + 10} y={p.y + 19} className="concept-map__number">
                    {n.number}
                    {isDone ? ' ✓ understood' : ''}
                    {n.status === 'draft' ? ' · draft' : ''}
                  </text>
                  <text x={p.x + 10} y={p.y + 36} className="concept-map__title">
                    {n.title.length > 26 ? `${n.title.slice(0, 25)}…` : n.title}
                  </text>
                </g>
              </a>
            );
          })}
        </svg>
      </div>
      <p className="muted small" data-testid="progress-count">
        {done.length > 0
          ? `${nodes.filter((n) => done.includes(n.id)).length} of ${nodes.length} concepts marked as understood (saved in this browser).`
          : 'Mark concepts as understood at the bottom of each page to track your progress here.'}
      </p>
    </div>
  );
}
