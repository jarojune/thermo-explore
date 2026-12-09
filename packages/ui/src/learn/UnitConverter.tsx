/**
 * Unit converter (curriculum 0.1). Type any quantity with a unit ("65 mph", "2.5 atm",
 * "300 K") and a target unit; it converts, or explains why the dimensions do not match.
 * Uses the same unit tables as every calculation on the site.
 */

import { useId, useState } from 'react';
import {
  UnitError,
  convert,
  dimEquals,
  formatDimension,
  parseQuantity,
  parseUnit,
} from '@thermo/core';
import { formatNumber } from '../format';

export interface UnitConverterProps {
  /** Starting input, e.g. "65 mph". */
  from?: string;
  /** Starting target unit, e.g. "m/s". */
  to?: string;
  /** Example conversions offered as one-click chips. */
  examples?: { from: string; to: string }[];
}

const DEFAULT_EXAMPLES = [
  { from: '65 mph', to: 'm/s' },
  { from: '1 atm', to: 'kPa' },
  { from: '20 °C', to: 'K' },
  { from: '1 kWh', to: 'MJ' },
  { from: '6 ft', to: 'm' },
  { from: '1 u', to: 'kg' },
];

type Result = { ok: true; text: string; detail: string } | { ok: false; text: string };

export function convertText(from: string, to: string): Result {
  let q;
  try {
    q = parseQuantity(from);
  } catch (e) {
    return {
      ok: false,
      text: e instanceof UnitError ? e.message : 'Could not read that quantity.',
    };
  }
  let target;
  try {
    target = parseUnit(to.trim());
  } catch (e) {
    return { ok: false, text: e instanceof UnitError ? e.message : 'Could not read that unit.' };
  }
  if (!dimEquals(q.unit.dimension, target.dimension)) {
    return {
      ok: false,
      text: `Cannot convert: ${q.unit.symbol} is ${formatDimension(q.unit.dimension)} but ${target.symbol} is ${formatDimension(target.dimension)}.`,
    };
  }
  const value = convert(q.value, q.unit, target);
  return {
    ok: true,
    text: `${from.trim()} = ${formatNumber(value, 6)} ${to.trim()}`,
    detail: `In SI base units: ${formatNumber(q.si, 6)} ${formatDimension(q.unit.dimension)}`,
  };
}

export function UnitConverter({
  from = '65 mph',
  to = 'm/s',
  examples = DEFAULT_EXAMPLES,
}: UnitConverterProps) {
  const [input, setInput] = useState(from);
  const [target, setTarget] = useState(to);
  const uid = useId();
  const r = convertText(input, target);
  return (
    <section className="unit-converter card" aria-labelledby={`${uid}-h`}>
      <h3 id={`${uid}-h`}>Unit converter</h3>
      <div className="unit-converter__row">
        <label htmlFor={`${uid}-from`}>Quantity</label>
        <input
          id={`${uid}-from`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        <label htmlFor={`${uid}-to`}>Convert to</label>
        <input
          id={`${uid}-to`}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      <p
        className={`unit-converter__result ${r.ok ? '' : 'field-error'}`}
        aria-live="polite"
        data-testid="converter-result"
      >
        {r.text}
      </p>
      {r.ok && <p className="muted small">{r.detail}</p>}
      <div className="presets" role="group" aria-label="Examples">
        <span className="muted">Try:</span>
        {examples.map((ex) => (
          <button
            key={`${ex.from}→${ex.to}`}
            type="button"
            className="chip"
            onClick={() => {
              setInput(ex.from);
              setTarget(ex.to);
            }}
          >
            {ex.from} → {ex.to}
          </button>
        ))}
      </div>
    </section>
  );
}
