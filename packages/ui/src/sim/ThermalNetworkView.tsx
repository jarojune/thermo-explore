/**
 * Thermal Network view (curriculum 2.1, 2.5): bodies coloured by temperature, contacts with
 * arrows showing which way heat flows and how fast, and (option `entropy`) an entropy meter
 * with a bar for each body and for the total.
 *
 * Options (from <Sim view={…}>): entropy (show the entropy meter), ledger (show the heat
 * passed through each contact so far).
 */

import { useRef } from 'react';
import { LAYOUTS, decodeNetworkSnapshot, type NetworkSnapshot } from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { SPEED_PALETTE } from '../viz/ParticleCanvas';
import { formatNumber } from '../format';
import { useLive } from '../hooks';
import type { ViewProps } from './view-props';

const NAMES = ['A', 'B', 'C'] as const;
/** Contacts by index, as in the engine: A–B, B–C, A–C. */
const LINKS = [
  [0, 1],
  [1, 2],
  [0, 2],
] as const;

const W = 560;
const H = 250;

/** Body centres for each arrangement (C's position in the thermometer layout moves). */
function positions(s: NetworkSnapshot): [number, number][] {
  switch (s.layout) {
    case LAYOUTS.chain:
      return [
        [110, 125],
        [280, 125],
        [450, 125],
      ];
    case LAYOUTS.triangle:
      return [
        [130, 182],
        [430, 182],
        [280, 64],
      ];
    case LAYOUTS.thermometer:
      return [
        [160, 160],
        [400, 160],
        [s.thermoAt === 0 ? 160 : 400, 50],
      ];
    default:
      return [
        [190, 125],
        [370, 125],
        [0, 0],
      ];
  }
}

/** Side of a body's square, growing slowly with its heat capacity (40 to 105 px). */
const side = (C: number) => 40 + 13 * Math.log10(Math.max(10, C) / 10);

/** Half the size of body i as drawn (the thermometer is a small rounded square). */
function halfSize(s: NetworkSnapshot, i: number): number {
  return s.layout === LAYOUTS.thermometer && i === 2 ? 14 : side(s.C[i]!) / 2;
}

/**
 * Where a contact's arrow and label go: the middle of the stretch of the contact between the
 * two squares' edges, so a large body never covers them.
 */
export function linkAnchor(
  p1: readonly [number, number],
  p2: readonly [number, number],
  h1: number,
  h2: number,
): { x: number; y: number; ux: number; uy: number } {
  const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const ux = (p2[0] - p1[0]) / L;
  const uy = (p2[1] - p1[1]) / L;
  // Distance from a square's centre to its edge along (ux, uy).
  const edge = (h: number) => h / Math.max(Math.abs(ux), Math.abs(uy));
  const d1 = edge(h1);
  const d = d1 + (L - d1 - edge(h2)) / 2;
  return { x: p1[0] + ux * d, y: p1[1] + uy * d, ux, uy };
}

function colour(T: number, lo: number, hi: number): string {
  const t = hi > lo ? (T - lo) / (hi - lo) : 0.5;
  const i = Math.round(Math.min(1, Math.max(0, t)) * (SPEED_PALETTE.length - 1));
  return SPEED_PALETTE[i]!;
}

function present(s: NetworkSnapshot): boolean[] {
  return [true, true, s.layout !== LAYOUTS.pair];
}

function linkActive(s: NetworkSnapshot, l: number): boolean {
  switch (s.layout) {
    case LAYOUTS.pair:
      return l === 0;
    case LAYOUTS.chain:
      return l !== 2;
    case LAYOUTS.thermometer:
      return s.thermoAt === 0 ? l === 2 : l === 1;
    default:
      return true;
  }
}

export function ThermalNetworkView({ id, options = {} }: ViewProps) {
  const ch = simChannel(id);
  const buf = useLive(ch.snapshot, null);
  const readout = useLive(ch.readout, null);
  const flowScale = useRef({ key: '', max: 0 });
  const sMax = useRef({ key: '', max: 0 });
  if (!buf) {
    return (
      <div className="thermal-network">
        <div className="thermal-network__stage" aria-hidden="true" />
      </div>
    );
  }
  const s = decodeNetworkSnapshot(buf);
  const pos = positions(s);
  const has = present(s);
  const shown = pos.filter((_, i) => has[i]);
  const centre = [
    shown.reduce((t, p) => t + p[0], 0) / shown.length,
    shown.reduce((t, p) => t + p[1], 0) / shown.length,
  ] as const;
  const T0s = s.T0.filter((_, i) => has[i]);
  const lo = Math.min(...T0s) - 5;
  const hi = Math.max(...T0s) + 5;
  // Scales that only grow during a run, so arrows and bars shrink as things settle.
  const key = `${readout?.epoch ?? 0}:${s.layout}:${s.T0.join(',')}:${s.C.join(',')}`;
  if (flowScale.current.key !== key) flowScale.current = { key, max: 0 };
  if (sMax.current.key !== key) sMax.current = { key, max: 0 };
  const flows = s.flow.map((f, l) => (linkActive(s, l) ? f : 0));
  flowScale.current.max = Math.max(flowScale.current.max, ...flows.map(Math.abs));

  const dS = s.T.map((T, i) => (has[i] ? s.C[i] * Math.log(T / s.T0[i]) : 0));
  const total = dS.reduce((a, b) => a + b, 0);
  sMax.current.max = Math.max(sMax.current.max, ...dS.map(Math.abs), Math.abs(total), 1e-12);

  const label =
    `Bodies in thermal contact: ` +
    NAMES.filter((_, i) => has[i])
      .map((n, i) => `${n} at ${formatNumber(s.T[i]!, 4)} K`)
      .join(', ') +
    '. ' +
    flows
      .map((f, l) => {
        if (!linkActive(s, l) || Math.abs(f) < 1e-9) return '';
        const [a, b] = LINKS[l]!;
        const [from, to] = f > 0 ? [a, b] : [b, a];
        return `Heat flows from ${NAMES[from]} to ${NAMES[to]} at ${formatNumber(Math.abs(f), 3)} W. `;
      })
      .join('');

  return (
    <div className="thermal-network">
      <svg
        className="thermal-network__stage"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        data-testid="network-stage"
      >
        {LINKS.map(([a, b], l) => {
          if (!linkActive(s, l) || !has[a] || !has[b]) return null;
          const [x1, y1] = pos[a]!;
          const [x2, y2] = pos[b]!;
          const f = flows[l]!;
          const rel = flowScale.current.max > 0 ? Math.abs(f) / flowScale.current.max : 0;
          const [fx, fy, tx, ty] = f >= 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
          const ang = (Math.atan2(ty - fy, tx - fx) * 180) / Math.PI;
          const at = linkAnchor(pos[a]!, pos[b]!, halfSize(s, a), halfSize(s, b));
          const mx = at.x;
          const my = at.y;
          // Label: below a horizontal contact, beside a vertical one, and outside the triangle
          // (away from the bodies' centre) for a slanted one.
          const horizontal = Math.abs(at.uy) < 1e-9;
          const vertical = Math.abs(at.ux) < 1e-9;
          let nx = -at.uy;
          let ny = at.ux;
          if ((mx - centre[0]) * nx + (my - centre[1]) * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
          const lx = horizontal ? mx : vertical ? mx + 14 : mx + 22 * nx;
          const ly = horizontal ? my + 30 : vertical ? my + 5 : my + 22 * ny + 5;
          const anchor = horizontal ? 'middle' : vertical || nx > 0 ? 'start' : 'end';
          return (
            <g key={l} className="network-link">
              <line x1={x1} y1={y1} x2={x2} y2={y2} className="network-link__bar" />
              {rel > 0.01 && (
                <g
                  transform={`translate(${mx} ${my}) rotate(${ang})`}
                  className="network-link__flow"
                >
                  <line x1={-18} y1={0} x2={10} y2={0} strokeWidth={2 + 8 * rel} />
                  <path
                    d={`M 18 0 L ${4 - 4 * rel} ${-7 - 5 * rel} L ${4 - 4 * rel} ${7 + 5 * rel} z`}
                  />
                </g>
              )}
              <text x={lx} y={ly} textAnchor={anchor} className="network-link__label">
                {Math.abs(f) < 1e-9 ? 'no flow' : `${formatNumber(Math.abs(f), 3)} W`}
              </text>
            </g>
          );
        })}
        {NAMES.map((n, i) => {
          if (!has[i]) return null;
          const [x, y] = pos[i]!;
          const thermo = s.layout === LAYOUTS.thermometer && i === 2;
          const a = 2 * halfSize(s, i);
          // Temperature below the body, except where that would collide with a contact label
          // or leave the picture: beside it, on the outer side, in the triangle.
          const beside = thermo || s.layout === LAYOUTS.triangle;
          const left = s.layout === LAYOUTS.triangle && i === 0;
          return (
            <g key={n} className="network-body" data-body={n}>
              <rect
                x={x - a / 2}
                y={y - a / 2}
                width={a}
                height={a}
                rx={thermo ? 14 : 8}
                fill={colour(s.T[i]!, lo, hi)}
              />
              <text x={x} y={y + 5} textAnchor="middle" className="network-body__name">
                {thermo ? 'C' : n}
              </text>
              <text
                x={beside ? x + (left ? -1 : 1) * (a / 2 + 8) : x}
                y={beside ? y + 5 : y + a / 2 + 18}
                textAnchor={beside ? (left ? 'end' : 'start') : 'middle'}
                className="network-body__temp"
              >
                {formatNumber(s.T[i]!, 4)} K{thermo ? ' (thermometer)' : ''}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="instruments">
        {options.entropy === true && (
          <EntropyMeter dS={dS} total={total} has={has} max={sMax.current.max} />
        )}
        {readout && (
          <p className="instrument-note" data-testid="network-ledger">
            Energy check: total change {formatNumber(readout.obs.dU ?? 0, 2)} J (heat only moves
            between the bodies).
            {options.ledger === true && (
              <>
                {' '}
                Heat passed so far: A→B {formatNumber(readout.obs.QAB ?? 0, 3)} J
                {has[2] && (
                  <>
                    , B→C {formatNumber(readout.obs.QBC ?? 0, 3)} J, A→C{' '}
                    {formatNumber(readout.obs.QAC ?? 0, 3)} J
                  </>
                )}
                .
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

function EntropyMeter({
  dS,
  total,
  has,
  max,
}: {
  dS: number[];
  total: number;
  has: boolean[];
  max: number;
}) {
  const rows = [
    ...NAMES.map((n, i) => ({ label: `ΔS of ${n}`, v: dS[i]!, show: has[i]! })),
    { label: 'ΔS total', v: total, show: true },
  ].filter((r) => r.show);
  const BW = 220;
  const mid = BW / 2;
  return (
    <div className="entropy-meter" data-testid="entropy-meter">
      <div className="gauge__label">Entropy meter (change since the start)</div>
      <table>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className={r.label === 'ΔS total' ? 'is-total' : ''}>
              <th scope="row">{r.label}</th>
              <td>
                <svg viewBox={`0 0 ${BW} 14`} width={BW} height={14} aria-hidden="true">
                  <line x1={mid} x2={mid} y1={0} y2={14} className="entropy-meter__axis" />
                  <rect
                    className={r.v >= 0 ? 'entropy-meter__up' : 'entropy-meter__down'}
                    x={r.v >= 0 ? mid : mid - (Math.abs(r.v) / max) * (mid - 2)}
                    y={2}
                    width={(Math.abs(r.v) / max) * (mid - 2)}
                    height={10}
                  />
                </svg>
              </td>
              <td className="num">{formatSigned(r.v)} J/K</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatSigned(x: number): string {
  if (Math.abs(x) < 5e-6) return '0';
  return `${x > 0 ? '+' : '−'}${formatNumber(Math.abs(x), 3)}`;
}
