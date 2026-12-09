/**
 * Live equation (architecture §6.2): the registry's LaTeX with every symbol annotated.
 * Hovering or focusing a symbol shows what it means and, when the equation is bound to a
 * sim, its current value. With `check`, the equation is put to the test: the chosen symbol's
 * measured value is compared with what the equation predicts from the others.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { atom } from 'nanostores';
import { type Equation as Eq, requireEquation, rewriteSymbols } from '@thermo/core';
import { type Readout, type Params, simChannel } from '@thermo/runtime';
import { renderTex, Tex } from './Tex';
import { type Binding, type BoundValue, resolveBinding } from './bindings';
import { formatMeasurement, formatQuantity, formatNumber } from './format';
import { useLive, useViewer } from './hooks';

export interface EquationProps {
  /** Equation id from the registry. */
  id: string;
  /** Sim id to take live values from. */
  bind?: string;
  /** Per-symbol bindings (see bindings.ts). */
  bindings?: Record<string, Binding>;
  /** Symbol to check: compare its measured value with the equation's prediction. */
  check?: string;
  /** Display units per symbol. */
  units?: Record<string, string>;
  /** Hide the symbol table. */
  compact?: boolean;
}

const attr = (key: string) => key.replace(':', '-');
const EMPTY_PARAMS = atom<Params>({});
const EMPTY_READOUT = atom<Readout | null>(null);

interface Row {
  key: string;
  latex: string;
  name: string;
  quantity: string | null;
  unit: string;
  bound: BoundValue | null;
}

function rows(
  eq: Eq,
  params: Params,
  readout: Readout | null,
  bindings: Record<string, Binding>,
  live: boolean,
): Row[] {
  return [
    ...Object.values(eq.symbols).map((s) => ({
      key: s.key,
      latex: s.latex,
      name: s.name,
      quantity: s.q.id,
      unit: s.q.siUnit,
      bound: live ? resolveBinding(bindings[s.key], s.q.id, params, readout) : null,
    })),
    ...eq.constants.map((c) => ({
      key: `const:${c.id}`,
      latex: c.symbol,
      name: c.name,
      quantity: null,
      unit: c.siUnit,
      bound: { value: c.value, source: 'fixed' as const },
    })),
  ];
}

function formatBound(row: Row, units: Record<string, string>): string {
  const b = row.bound;
  if (!b) return '—';
  if (!row.quantity) return `${formatNumber(b.value, 6)} ${row.unit}`;
  const u = units[row.key];
  return b.stderr !== undefined && Number.isFinite(b.stderr)
    ? formatMeasurement(b.value, b.stderr, row.quantity, u)
    : formatQuantity(b.value, row.quantity, u);
}

const SOURCE_LABEL: Record<BoundValue['source'], string> = {
  measured: 'measured (average)',
  instant: 'measured (now)',
  set: 'set',
  fixed: 'constant',
};

export function Equation({
  id,
  bind,
  bindings = {},
  check,
  units = {},
  compact = false,
}: EquationProps) {
  const eq = requireEquation(id);
  const channel = bind ? simChannel(bind) : null;
  const params = useLive(channel?.params ?? EMPTY_PARAMS, {});
  const readout = useLive(channel?.readout ?? EMPTY_READOUT, null);
  const [active, setActive] = useState<string | null>(null);
  const [tip, setTip] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLElement>(null);
  const legendId = useId();
  useViewer(bind, figure);

  const html = useMemo(
    () =>
      renderTex(
        rewriteSymbols(eq, (ref) => `\\htmlData{sym=${attr(ref.key)}}{${ref.latex}}`),
        true,
      ),
    [eq],
  );
  const table = rows(eq, params, readout, bindings, Boolean(bind));
  const activeRow = table.find((r) => r.key === active) ?? null;

  // Highlight the active symbol and place the tooltip under its first occurrence.
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    let first: Element | null = null;
    root.querySelectorAll<HTMLElement>('[data-sym]').forEach((el) => {
      const on = active !== null && el.dataset.sym === attr(active);
      el.classList.toggle('is-active', on);
      if (on && !first) first = el;
    });
    if (first) {
      const r = (first as Element).getBoundingClientRect();
      const b = root.getBoundingClientRect();
      setTip({ left: r.left - b.left + r.width / 2, top: r.bottom - b.top + 6 });
    } else setTip(null);
  }, [active, html]);

  const symbolAt = (target: EventTarget | null) => {
    const el = (target as Element | null)?.closest?.('[data-sym]') as HTMLElement | null;
    const key = el?.dataset.sym;
    return table.find((r) => attr(r.key) === key)?.key ?? null;
  };

  let verdict: React.ReactNode = null;
  if (check && bind) {
    const measured = table.find((r) => r.key === check)?.bound ?? null;
    const given: Record<string, number> = {};
    let complete = true;
    for (const r of table) {
      if (r.key === check || r.key.startsWith('const:')) continue;
      if (!r.bound) complete = false;
      else given[r.key] = r.bound.value;
    }
    const sym = eq.symbols[check]!;
    if (measured && complete) {
      const predicted = eq.solveFor(check, given);
      const diff = measured.value - predicted;
      const sigma = measured.stderr && Number.isFinite(measured.stderr) ? measured.stderr : NaN;
      const z = diff / sigma;
      const rel = diff / predicted;
      verdict = (
        <p className="equation-check" data-testid="equation-check">
          <span>
            Measured <Tex tex={sym.latex} /> ={' '}
            <strong>
              {formatBound(
                table.find((r) => r.key === check)!,
                units,
              )}
            </strong>
          </span>
          <span>
            {' '}
            · equation predicts <strong>{formatQuantity(predicted, sym.q.id, units[check])}</strong>
          </span>
          <span className="muted">
            {' '}
            ({rel >= 0 ? '+' : '−'}
            {Math.abs(rel * 100).toFixed(1)} %
            {Number.isFinite(z) ? `, ${Math.abs(z).toFixed(1)} σ` : ', error bar pending'})
          </span>
        </p>
      );
    } else {
      verdict = (
        <p className="equation-check muted" data-testid="equation-check">
          Run the simulation to test this equation.
        </p>
      );
    }
  }

  return (
    <figure
      ref={figure}
      className="live-equation"
      aria-describedby={compact ? undefined : legendId}
    >
      <div
        className="live-equation__display"
        ref={box}
        onPointerOver={(e) => setActive(symbolAt(e.target))}
        onPointerLeave={() => setActive(null)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {activeRow && tip && (
        <div className="symbol-tip" role="tooltip" style={{ left: tip.left, top: tip.top }}>
          <strong>{activeRow.name}</strong>
          {activeRow.bound && (
            <span>
              {' '}
              = {formatBound(activeRow, units)}{' '}
              <span className="muted">({SOURCE_LABEL[activeRow.bound.source]})</span>
            </span>
          )}
        </div>
      )}
      {verdict}
      {!compact && (
        <table className="symbols live-equation__legend" id={legendId}>
          <caption className="visually-hidden">Symbols in {eq.name}</caption>
          <thead>
            <tr>
              <th scope="col">Symbol</th>
              <th scope="col">Meaning</th>
              <th scope="col">{bind ? 'Value now' : 'SI unit'}</th>
            </tr>
          </thead>
          <tbody>
            {table.map((r) => (
              <tr
                key={r.key}
                tabIndex={0}
                className={r.key === active ? 'is-active' : undefined}
                onFocus={() => setActive(r.key)}
                onBlur={() => setActive(null)}
                onPointerEnter={() => setActive(r.key)}
                onPointerLeave={() => setActive(null)}
              >
                <td>
                  <Tex tex={r.latex} />
                </td>
                <td>{r.name}</td>
                <td data-testid={`value-${r.key}`}>
                  {bind ? formatBound(r, units) : r.unit}
                  {bind && r.bound && (
                    <span className="muted source"> {SOURCE_LABEL[r.bound.source]}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
