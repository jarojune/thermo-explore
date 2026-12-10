/**
 * A number box that lets the reader type freely.
 *
 * While the box has focus, what the reader types is kept as a draft and never rewritten: they
 * can delete the whole value and type a new one. A draft that is a number inside [min, max] is
 * applied at once, so the simulation follows the typing. A draft outside the range shows the
 * allowed range and is applied, clamped, on Enter or when focus leaves; an empty or unreadable
 * draft is dropped. Escape restores the current value (focus stays in the box).
 */

import { useEffect, useId, useRef, useState } from 'react';
import { formatNumber } from './format';

export interface NumberFieldProps {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  step?: number | 'any';
  /** Accessible name. */
  label: string;
  /** Unit shown in the range hint, e.g. "K". */
  unit?: string;
  /** Text shown for the committed value (default: the value as is). */
  format?: (v: number) => string;
  className?: string;
}

export function NumberField({
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  integer = false,
  step = integer ? 1 : 'any',
  label,
  unit,
  format = (v) => String(v),
  className,
}: NumberFieldProps) {
  const hintId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // A value changed from elsewhere (a slider, a preset) replaces a draft the reader has left.
  useEffect(() => {
    if (document.activeElement !== input.current) setDraft(null);
  }, [value]);
  const parse = (s: string) => {
    if (s.trim() === '') return NaN;
    const v = Number(s);
    return integer ? Math.round(v) : v;
  };
  const parsed = draft === null ? value : parse(draft);
  const outside = draft !== null && Number.isFinite(parsed) && (parsed < min || parsed > max);

  const commit = () => {
    if (draft === null) return;
    const v = parse(draft);
    if (Number.isFinite(v)) {
      const clamped = Math.min(max, Math.max(min, v));
      if (clamped !== value) onChange(clamped);
    }
    setDraft(null);
  };

  const range =
    Number.isFinite(min) && Number.isFinite(max)
      ? `Enter a value from ${formatNumber(min, 4)} to ${formatNumber(max, 4)}${unit ? ` ${unit}` : ''}.`
      : '';

  return (
    <span className="number-field">
      <input
        ref={input}
        type="number"
        className={className}
        aria-label={label}
        aria-invalid={outside || undefined}
        aria-describedby={outside ? hintId : undefined}
        inputMode={Number.isFinite(min) && min >= 0 ? 'decimal' : undefined}
        value={draft ?? format(value)}
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        step={step}
        onFocus={() => setDraft(format(value))}
        onChange={(e) => {
          const s = e.target.value;
          setDraft(s);
          const v = parse(s);
          if (Number.isFinite(v) && v >= min && v <= max && v !== value) onChange(v);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            (e.target as HTMLInputElement).select();
          } else if (e.key === 'Escape') {
            setDraft(null);
          }
        }}
      />
      {outside && (
        <span id={hintId} className="number-field__hint" role="status">
          {range}
        </span>
      )}
    </span>
  );
}
