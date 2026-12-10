/**
 * A labelled slider in the style of the simulation controls, for the stand-alone learning
 * widgets. With `log`, the slider moves in equal ratios (for temperatures spanning decades).
 */

import { useId, type ReactNode } from 'react';
import { formatNumber } from '../format';

export interface RangeControlProps {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  /** Step in the value (linear) or the number of slider positions (log, default 200). */
  step?: number;
  log?: boolean;
  unit?: string;
  /** Significant figures shown (default 3). */
  sig?: number;
  /** Override the displayed and spoken value. */
  format?: (v: number) => string;
  testId?: string;
}

export function RangeControl({
  label,
  value,
  min,
  max,
  onChange,
  step,
  log = false,
  unit,
  sig = 3,
  format,
  testId,
}: RangeControlProps) {
  const id = useId();
  const text = format ? format(value) : formatNumber(value, sig);
  const positions = step ?? 200;
  const toSlider = (v: number) =>
    log ? Math.round((Math.log(v / min) / Math.log(max / min)) * positions) : v;
  const fromSlider = (s: number) => (log ? min * (max / min) ** (s / positions) : s);
  return (
    <div className="param-control" data-testid={testId}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={log ? 0 : min}
        max={log ? positions : max}
        step={log ? 1 : (step ?? 'any')}
        value={toSlider(value)}
        aria-valuetext={`${text}${unit ? ` ${unit}` : ''}`}
        onChange={(e) => onChange(fromSlider(Number(e.target.value)))}
      />
      <span className="param-control__value">
        <output htmlFor={id}>{text}</output>
        {unit && <span className="unit"> {unit}</span>}
      </span>
    </div>
  );
}
