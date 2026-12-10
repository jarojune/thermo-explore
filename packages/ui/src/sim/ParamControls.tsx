/**
 * Controls generated from an engine's parameter schema (architecture §6.3): a slider and a
 * number field per parameter, in display units, plus optional presets. They write to the sim
 * channel, so controls can live anywhere on the page.
 */

import { useEffect, useId } from 'react';
import { type ParamSpec, getQuantity, isRelevant } from '@thermo/core';
import {
  compactNumber,
  fromDisplay,
  getEngine,
  paramUnit,
  setParams,
  simChannel,
  toDisplay,
} from '@thermo/runtime';
import { Tex } from '../Tex';
import { NumberField } from '../NumberField';
import { useLive } from '../hooks';

export interface Preset {
  label: string;
  /** Values in each parameter's display unit. */
  values: Record<string, number>;
  /**
   * Parameters set from the sim's latest measurement (SI) when the preset is chosen, e.g.
   * `{ H: 'Y' }` sets the Piston Lab's target height to where the piston is, so it stops.
   */
  hold?: Record<string, string>;
}

export interface ParamControlsProps {
  bind: string;
  engine: string;
  /** Subset and order of parameters to show (default: all). */
  keys?: string[];
  presets?: Preset[];
}

const STEPS = 1000;

function toPosition(spec: ParamSpec, si: number): number {
  const t =
    spec.scale === 'log'
      ? Math.log(si / spec.min) / Math.log(spec.max / spec.min)
      : (si - spec.min) / (spec.max - spec.min);
  return Math.round(Math.min(1, Math.max(0, t)) * STEPS);
}

function fromPosition(spec: ParamSpec, pos: number): number {
  const t = pos / STEPS;
  const v =
    spec.scale === 'log'
      ? spec.min * (spec.max / spec.min) ** t
      : spec.min + t * (spec.max - spec.min);
  return spec.integer ? Math.round(v) : v;
}

/** Display rounding: 3 significant figures for sliders (integers stay whole). */
function shown(spec: ParamSpec, si: number): number {
  const d = toDisplay(spec, si);
  return spec.integer ? Math.round(d) : Number(d.toPrecision(3));
}

/**
 * A preset's values in SI. A value outside its parameter's range would be clamped silently
 * (usually a value written in SI where the display unit was meant), so it is reported.
 */
export function presetToSI(engine: string, preset: Preset): Record<string, number> {
  const schema = getEngine(engine).params;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(preset.values)) {
    const spec = schema[k];
    if (!spec) {
      console.error(`${engine}: preset "${preset.label}" sets unknown parameter "${k}"`);
      continue;
    }
    const si = fromDisplay(spec, v);
    const slack = 1e-9 * Math.max(Math.abs(spec.min), Math.abs(spec.max));
    if (!(si >= spec.min - slack && si <= spec.max + slack)) {
      const unit = paramUnit(spec);
      console.error(
        `${engine}: ${preset.label ? `preset "${preset.label}"` : 'initial params'} set ${k} = ${v}` +
          `${unit === '1' ? '' : ` ${unit}`}, outside ${compactNumber(toDisplay(spec, spec.min))} to ` +
          `${compactNumber(toDisplay(spec, spec.max))} (values are in display units)`,
      );
    }
    out[k] = si;
  }
  return out;
}

/** A preset's values in SI, with any `hold` parameters read from the latest readout. */
export function applyPreset(bind: string, engine: string, preset: Preset): Record<string, number> {
  const out = presetToSI(engine, preset);
  const obs = simChannel(bind).readout.get()?.obs;
  for (const [k, key] of Object.entries(preset.hold ?? {})) {
    const v = obs?.[key];
    if (v !== undefined && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

function Control({ bind, spec, value }: { bind: string; spec: ParamSpec; value: number }) {
  const id = useId();
  const unit = paramUnit(spec);
  const q = spec.quantity ? getQuantity(spec.quantity) : undefined;
  const unitText = unit === '1' ? '' : unit;
  const label = spec.label ?? q?.name ?? spec.key;
  const set = (si: number) => setParams(bind, { [spec.key]: si });
  if (spec.options?.length) {
    return (
      <div className="param-control param-control--select">
        <label htmlFor={`${id}-select`}>{label}</label>
        <select id={`${id}-select`} value={value} onChange={(e) => set(Number(e.target.value))}>
          {spec.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
  return (
    <div className="param-control">
      <label htmlFor={`${id}-range`}>
        {label} {(spec.symbol ?? q?.symbol) && <Tex tex={spec.symbol ?? q!.symbol} />}
      </label>
      <input
        id={`${id}-range`}
        type="range"
        min={0}
        max={STEPS}
        value={toPosition(spec, value)}
        aria-valuetext={`${shown(spec, value)} ${unitText}`.trim()}
        onChange={(e) => set(fromPosition(spec, Number(e.target.value)))}
      />
      <span className="param-control__value">
        <NumberField
          label={`${label}${unitText ? ` in ${unitText}` : ''}`}
          value={shown(spec, value)}
          min={Number(compactNumber(toDisplay(spec, spec.min)))}
          max={Number(compactNumber(toDisplay(spec, spec.max)))}
          integer={spec.integer === true}
          unit={unitText}
          onChange={(v) => set(fromDisplay(spec, v))}
        />
        <span className="unit">{unitText}</span>
      </span>
    </div>
  );
}

export function ParamControls({ bind, engine, keys, presets }: ParamControlsProps) {
  const params = useLive(simChannel(bind).params, {});
  const schema = getEngine(engine).params;
  // Check every preset once, so a value out of range shows up when the page loads.
  useEffect(() => {
    for (const p of presets ?? []) presetToSI(engine, p);
  }, [engine, presets]);
  const specs = (keys ?? Object.keys(schema))
    .map((k) => schema[k]!)
    .filter((spec) => spec && isRelevant(spec, params));
  return (
    <div className="param-controls" role="group" aria-label="Simulation parameters">
      {specs.map((spec) => (
        <Control key={spec.key} bind={bind} spec={spec} value={params[spec.key] ?? spec.default} />
      ))}
      {presets && presets.length > 0 && (
        <div className="presets" role="group" aria-label="Presets">
          <span className="muted">Presets:</span>
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              className="chip"
              onClick={() => setParams(bind, applyPreset(bind, engine, p))}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
