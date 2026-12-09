/**
 * Boundary explorer (curriculum 1.1): choose what the wall lets through and see what can
 * cross (matter, heat, work), what kind of system that makes, and which of its totals can
 * change. Drawn in the site's visual grammar: heat is a wavy red arrow, work a straight blue
 * one.
 */

import { useId, useState } from 'react';
import { boundary as B } from '@thermo/core';

const KIND_TEXT: Record<B.SystemKind, string> = {
  isolated: 'Isolated: nothing crosses, so its energy and contents are fixed.',
  closed: 'Closed: energy can cross (as heat or work), matter cannot.',
  open: 'Open: matter can cross, carrying energy with it.',
};

export function BoundaryExplorer() {
  const [b, setB] = useState<B.Boundary>({ permeable: false, diathermal: true, movable: false });
  const uid = useId();
  const kind = B.classifySystem(b);
  const change = B.canChange(b);
  const crossing = B.exchanges(b);
  const toggle = (key: keyof B.Boundary) => setB((x) => ({ ...x, [key]: !x[key] }));

  return (
    <section className="boundary-explorer card" aria-labelledby={`${uid}-h`}>
      <h3 id={`${uid}-h`}>What can cross the boundary?</h3>
      <div className="boundary-explorer__grid">
        <svg
          viewBox="0 0 240 200"
          role="img"
          aria-label={`A ${kind} system. Crossing the boundary: ${crossing.length ? crossing.join(', ') : 'nothing'}.`}
          data-testid="boundary-diagram"
        >
          <rect
            x={60}
            y={b.movable ? 70 : 50}
            width={120}
            height={b.movable ? 100 : 120}
            className={`boundary-wall ${b.diathermal ? 'is-diathermal' : 'is-adiabatic'} ${b.permeable ? 'is-permeable' : ''}`}
          />
          {b.movable && (
            <g className="piston">
              <rect x={60} y={58} width={120} height={12} />
              <line x1={120} y1={58} x2={120} y2={28} />
            </g>
          )}
          {[
            [85, 110],
            [140, 95],
            [110, 140],
            [155, 150],
            [90, 155],
            [130, 120],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={5} className="gas-dot" />
          ))}
          {b.diathermal && (
            <path
              className="heat-arrow"
              d="M8,120 q6,-8 12,0 t12,0 t12,0 t12,0"
              markerEnd={`url(#${uid}-heat)`}
            />
          )}
          {b.movable && (
            <path className="work-arrow" d="M150,10 L150,50" markerEnd={`url(#${uid}-work)`} />
          )}
          {b.permeable && (
            <g className="matter-flow">
              <circle cx={200} cy={110} r={5} className="gas-dot" />
              <circle cx={218} cy={100} r={5} className="gas-dot" />
              <path d="M186,120 L230,120" markerEnd={`url(#${uid}-matter)`} />
            </g>
          )}
          <defs>
            {(['heat', 'work', 'matter'] as const).map((k) => (
              <marker
                key={k}
                id={`${uid}-${k}`}
                viewBox="0 0 10 10"
                refX={8}
                refY={5}
                markerWidth={6}
                markerHeight={6}
                orient="auto-start-reverse"
              >
                <path d="M0,0 L10,5 L0,10 z" className={`marker-${k}`} />
              </marker>
            ))}
          </defs>
        </svg>
        <div>
          <fieldset className="boundary-explorer__toggles">
            <legend>The wall…</legend>
            <label>
              <input type="checkbox" checked={b.permeable} onChange={() => toggle('permeable')} />{' '}
              lets matter through (permeable)
            </label>
            <label>
              <input type="checkbox" checked={b.diathermal} onChange={() => toggle('diathermal')} />{' '}
              lets heat through (diathermal)
            </label>
            <label>
              <input type="checkbox" checked={b.movable} onChange={() => toggle('movable')} /> can
              move, so work can be done
            </label>
          </fieldset>
          <p aria-live="polite" data-testid="boundary-kind">
            <strong>{KIND_TEXT[kind]}</strong>
          </p>
          <ul className="small">
            <li>Energy can change: {change.energy ? 'yes' : 'no'}</li>
            <li>Number of particles can change: {change.particles ? 'yes' : 'no'}</li>
            <li>Volume can change: {change.volume ? 'yes' : 'no'}</li>
          </ul>
          <div className="presets" role="group" aria-label="Examples">
            <span className="muted">Examples:</span>
            {B.BOUNDARY_EXAMPLES.map((ex) => (
              <button
                key={ex.name}
                type="button"
                className="chip"
                onClick={() => setB(ex.boundary)}
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
