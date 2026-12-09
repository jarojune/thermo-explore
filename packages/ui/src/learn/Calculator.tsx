/**
 * Calculator generated from a registry equation: pick the unknown, type the others with any
 * units ("2 L", "25 °C", "1 atm"), and the equation's own solver does the rest. Symbols with
 * no closed form are solved numerically, through the same code the contract tests check.
 */

import { useId, useMemo, useState } from 'react';
import {
  UnitError,
  dimEquals,
  fromSI,
  parseQuantity,
  parseUnit,
  requireEquation,
} from '@thermo/core';
import { Tex } from '../Tex';
import { formatNumber } from '../format';

export interface CalculatorProps {
  id: string;
  /** Symbol solved for initially. */
  solveFor?: string;
}

type Parsed = { si: number } | { error: string };

function parseInput(
  text: string,
  dimension: Parameters<typeof dimEquals>[0],
  name: string,
): Parsed {
  const t = text.trim();
  if (!t) return { error: `Enter ${name.toLowerCase()}.` };
  try {
    const bare = /^[-+−]?[\d.]+(e[-+]?\d+)?$/i.test(t);
    const q = bare ? null : parseQuantity(t);
    if (q && !dimEquals(q.unit.dimension, dimension))
      return { error: `That unit is not a ${name.toLowerCase()}.` };
    if (bare && !dimEquals(dimension, parseUnit('1').dimension))
      return { error: 'Add a unit, e.g. "300 K".' };
    return { si: q ? q.si : Number(t.replace('−', '-')) };
  } catch (e) {
    return { error: e instanceof UnitError ? e.message : 'Could not read that value.' };
  }
}

function defaultText(si: number, unit: string): string {
  const v = unit === '1' ? si : fromSI(si, unit);
  return unit === '1' ? String(Number(v.toPrecision(6))) : `${Number(v.toPrecision(6))} ${unit}`;
}

export function Calculator({ id, solveFor }: CalculatorProps) {
  const eq = requireEquation(id);
  const keys = eq.symbolKeys;
  const formId = useId();
  const [target, setTarget] = useState(solveFor && keys.includes(solveFor) ? solveFor : keys[0]!);
  const example = eq.examples[0];
  const [texts, setTexts] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    const known = { ...example?.given, ...example?.expect };
    for (const k of keys) {
      const s = eq.symbols[k]!;
      const v = known[k];
      out[k] = v === undefined ? '' : defaultText(v, s.q.displayUnits[0] ?? s.q.siUnit);
    }
    return out;
  });
  const targetQ = eq.symbols[target]!.q;
  const [outUnit, setOutUnit] = useState<string>(targetQ.displayUnits[0] ?? targetQ.siUnit);
  const unitChoices = targetQ.displayUnits.length ? targetQ.displayUnits : [targetQ.siUnit];
  const unit = unitChoices.includes(outUnit) ? outUnit : unitChoices[0]!;

  const parsed = useMemo(() => {
    const out: Record<string, Parsed> = {};
    for (const k of keys) {
      if (k === target) continue;
      const s = eq.symbols[k]!;
      out[k] = parseInput(texts[k] ?? '', s.q.dimension, s.name);
    }
    return out;
  }, [texts, target, keys, eq]);

  let result: { text: string } | { error: string };
  const errors = Object.values(parsed).filter((p): p is { error: string } => 'error' in p);
  if (errors.length) result = { error: 'Fix the highlighted inputs.' };
  else {
    try {
      const given = Object.fromEntries(
        Object.entries(parsed).map(([k, p]) => [k, (p as { si: number }).si]),
      );
      const si = eq.solveFor(target, given);
      if (!Number.isFinite(si)) throw new Error('no solution');
      const shown = unit === '1' ? si : fromSI(si, unit);
      result = { text: `${formatNumber(shown, 6)}${unit === '1' ? '' : ` ${unit}`}` };
    } catch {
      result = { error: 'No physical solution for these values.' };
    }
  }

  return (
    <form
      className="calculator"
      onSubmit={(e) => e.preventDefault()}
      aria-label={`${eq.name} calculator`}
    >
      <div className="calculator__equation">
        <Tex tex={eq.latex} display />
      </div>
      <fieldset>
        <legend>Solve for</legend>
        {keys.map((k) => (
          <label key={k} className="chip">
            <input
              type="radio"
              name={`${formId}-target`}
              value={k}
              checked={k === target}
              onChange={() => setTarget(k)}
            />{' '}
            <Tex tex={eq.symbols[k]!.latex} />{' '}
            <span className="visually-hidden">{eq.symbols[k]!.name}</span>
          </label>
        ))}
      </fieldset>
      <div className="calculator__inputs">
        {keys
          .filter((k) => k !== target)
          .map((k) => {
            const s = eq.symbols[k]!;
            const p = parsed[k];
            const err = p && 'error' in p ? p.error : null;
            return (
              <div key={k} className="calculator__row">
                <label htmlFor={`${formId}-${k}`}>
                  <Tex tex={s.latex} /> {s.name}
                </label>
                <input
                  id={`${formId}-${k}`}
                  value={texts[k] ?? ''}
                  onChange={(e) => setTexts({ ...texts, [k]: e.target.value })}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={err ? `${formId}-${k}-err` : undefined}
                  spellCheck={false}
                  autoComplete="off"
                />
                {err && (
                  <span id={`${formId}-${k}-err`} className="field-error">
                    {err}
                  </span>
                )}
              </div>
            );
          })}
      </div>
      <p className="calculator__result" aria-live="polite" data-testid="calculator-result">
        <Tex tex={eq.symbols[target]!.latex} /> ={' '}
        {'text' in result ? (
          <strong>{result.text}</strong>
        ) : (
          <span className="field-error">{result.error}</span>
        )}{' '}
        <label className="calculator__unit">
          <span className="visually-hidden">Result unit</span>
          <select value={unit} onChange={(e) => setOutUnit(e.target.value)}>
            {unitChoices.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
      </p>
      <p className="muted small">
        {eq.hasClosedForm(target) ? 'Closed-form solution' : 'Solved numerically'} from the registry
        equation <code>{eq.id}</code>. Constants:{' '}
        {eq.constants.map((c) => `${c.id} = ${formatNumber(c.value, 6)} ${c.siUnit}`).join(', ') ||
          'none'}
        .
      </p>
    </form>
  );
}
