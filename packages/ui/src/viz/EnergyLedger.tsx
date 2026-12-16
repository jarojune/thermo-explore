/**
 * Energy ledger (curriculum 2.2–2.4): signed bars for the heat Q into the system, the work W
 * done on it, and its change in internal energy ΔU, on one scale, with the first-law check
 * ΔU = Q + W written out. Used by the Piston Lab view and the Process Explorer.
 */

import { formatNumber } from '../format';

export interface EnergyLedgerProps {
  /** Heat into the system, J. */
  Q: number;
  /** Work done on the system, J. */
  W: number;
  /** Change in internal energy, J. */
  dU: number;
  /** Display unit and its size in joules (default eV). */
  unit?: { label: string; joules: number };
  title?: string;
  /** Scale (in the display unit) that bars fill; default: the largest |value|. */
  scale?: number;
  /** Label for ΔU (e.g. "ΔE of the gas"). */
  dULabel?: string;
  /**
   * The system's total energy, J. With nothing flowing in or out (Q = W = 0) the entries are
   * all rounding-sized; this sets the scale they are judged and drawn against.
   */
  reference?: number;
  /**
   * The residual the model's integrator error allows, J. The check turns red only beyond the
   * larger of this and 1 % of the largest entry. Without it, 10⁻³ of `reference` is allowed.
   */
  tolerance?: number;
}

const EV = 1.602_176_634e-19;

export function EnergyLedger({
  Q,
  W,
  dU,
  unit = { label: 'eV', joules: EV },
  title = 'Energy ledger',
  scale,
  dULabel = 'ΔU',
  reference,
  tolerance,
}: EnergyLedgerProps) {
  const v = (x: number) => x / unit.joules;
  const rows = [
    { key: 'Q', label: 'Q, heat in', value: v(Q), cls: 'ledger__heat' },
    { key: 'W', label: 'W, work on', value: v(W), cls: 'ledger__work' },
    { key: 'dU', label: dULabel, value: v(dU), cls: 'ledger__energy' },
  ];
  const ref = reference !== undefined && Number.isFinite(reference) ? Math.abs(v(reference)) : 0;
  const max = scale ?? Math.max(1e-30, 0.05 * ref, ...rows.map((r) => Math.abs(r.value)));
  const BW = 200;
  const mid = BW / 2;
  const residual = v(dU) - v(Q) - v(W);
  const size = Math.max(Math.abs(v(Q)), Math.abs(v(W)), Math.abs(v(dU)));
  const allowed =
    tolerance !== undefined && Number.isFinite(tolerance) ? Math.abs(v(tolerance)) : 1e-3 * ref;
  const closes = size === 0 || Math.abs(residual) <= Math.max(0.01 * size, allowed);
  return (
    <div className="ledger" data-testid="energy-ledger">
      <div className="gauge__label">{title}</div>
      <table>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.label}</th>
              <td>
                <svg viewBox={`0 0 ${BW} 14`} width={BW} height={14} aria-hidden="true">
                  <line x1={mid} x2={mid} y1={0} y2={14} className="ledger__axis" />
                  <rect
                    className={r.cls}
                    x={r.value >= 0 ? mid : mid - Math.min(1, Math.abs(r.value) / max) * (mid - 2)}
                    y={2}
                    width={Math.min(1, Math.abs(r.value) / max) * (mid - 2)}
                    height={10}
                  />
                </svg>
              </td>
              <td className="num">
                {signed(r.value)} {unit.label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`ledger__check ${closes ? 'is-correct' : 'is-incorrect'}`}>
        {dULabel} − (Q + W) = {signed(residual)} {unit.label}
        {closes ? ' (the first law holds)' : ''}
      </p>
    </div>
  );
}

function signed(x: number): string {
  if (x === 0 || Math.abs(x) < 5e-7) return '0';
  return `${x > 0 ? '+' : '−'}${formatNumber(Math.abs(x), 3)}`;
}
