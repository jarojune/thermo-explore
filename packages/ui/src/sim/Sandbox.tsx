/**
 * The Sandbox (curriculum 6.5): a free-form lab. Pick any engine, set every parameter (chambers,
 * pistons, partitions and their demon, reservoirs, species, materials…), switch the view's
 * options, and plot any observable against time. The whole setup lives in the URL, so a link
 * reproduces it: `?lab=piston-lab&view=chambers&plot=TL,TR&piston-lab.partition=3`.
 */

import { useEffect, useState } from 'react';
import { getQuantity } from '@thermo/core';
import { getEngine, replaceQuery, simChannel } from '@thermo/runtime';
import { Sim } from './Sim';
import { TimeSeries } from './TimeSeries';
import { autoUnit } from '../format';
import { useLive } from '../hooks';

interface ViewOption {
  key: string;
  label: string;
  /** Value when the box is unticked (the view's default). */
  fallback: boolean;
}

interface LabSpec {
  label: string;
  blurb: string;
  views: ViewOption[];
  timeUnit: string;
  timeLabel?: string;
  /** Observables to plot when none are chosen. */
  plot: string[];
}

export const SANDBOX_LABS: Record<string, LabSpec> = {
  'particle-lab': {
    label: 'Particle Lab',
    blurb: 'Hard discs (optionally attracting) in a box: gases, collisions, diffusion.',
    views: [
      { key: 'arrows', label: 'Velocity arrows', fallback: false },
      { key: 'track', label: 'Track one particle', fallback: false },
      { key: 'virial', label: 'Bulk (virial) pressure', fallback: false },
      { key: 'compressibility', label: 'Compressibility Z', fallback: false },
    ],
    timeUnit: 'ps',
    plot: ['T'],
  },
  'piston-lab': {
    label: 'Piston Lab',
    blurb:
      'A cylinder under a piston: two chambers, insulating, conducting or demon-kept partitions, two gases, walls held at a temperature.',
    views: [
      { key: 'ledger', label: 'Energy ledger', fallback: true },
      { key: 'chambers', label: 'Thermometer per chamber', fallback: false },
    ],
    timeUnit: 'ps',
    plot: ['T'],
  },
  'thermal-network': {
    label: 'Thermal Network',
    blurb: 'Bodies, reservoirs and contacts: heat flow, equilibrium and entropy.',
    views: [
      { key: 'entropy', label: 'Entropy meter', fallback: false },
      { key: 'ledger', label: 'Heat through each contact', fallback: false },
    ],
    timeUnit: 's',
    plot: ['TA', 'TB'],
  },
  'quanta-exchange': {
    label: 'Quanta Exchange',
    blurb: 'Einstein solids trading energy quanta: counting microstates, temperature as ∂S/∂U.',
    views: [
      { key: 'histogram', label: 'Histogram', fallback: true },
      { key: 'entropy', label: 'Entropy', fallback: true },
      { key: 'boltzmann', label: 'Boltzmann fit', fallback: false },
      { key: 'log', label: 'Log scale', fallback: false },
    ],
    timeUnit: 's',
    timeLabel: 'exchanges',
    plot: ['qA'],
  },
  'monte-carlo': {
    label: 'Monte Carlo',
    blurb: 'Metropolis sampling of spins: the paramagnet and the Ising model.',
    views: [
      { key: 'exact', label: 'Exact results', fallback: true },
      { key: 'fluctuations', label: 'C and χ from fluctuations', fallback: true },
    ],
    timeUnit: 's',
    timeLabel: 'sweeps',
    plot: ['m'],
  },
  'heat-grid': {
    label: 'Heat Grid',
    blurb:
      'A plate of materials with heaters and coolers: conduction, steady states, entropy production.',
    views: [
      { key: 'profile', label: 'Temperature profile', fallback: true },
      { key: 'brushes', label: 'Brushes', fallback: true },
      { key: 'entropy', label: 'Entropy production', fallback: false },
    ],
    timeUnit: 'min',
    plot: ['Tmean'],
  },
};

const ENGINES = Object.keys(SANDBOX_LABS);

/** Sandbox settings carried in the URL (beside the sim's own `<engine>.<param>` keys). */
export interface SandboxState {
  lab: string;
  view: Record<string, boolean>;
  plot: string[];
}

export function decodeSandbox(search: string, fallbackLab: string): SandboxState {
  const q = new URLSearchParams(search);
  const lab = q.get('lab') ?? '';
  const engine = ENGINES.includes(lab) ? lab : fallbackLab;
  const spec = SANDBOX_LABS[engine]!;
  const on = new Set((q.get('view') ?? '').split(',').filter(Boolean));
  const off = new Set((q.get('hide') ?? '').split(',').filter(Boolean));
  const view: Record<string, boolean> = {};
  for (const v of spec.views)
    view[v.key] = on.has(v.key) ? true : off.has(v.key) ? false : v.fallback;
  const plot = (q.get('plot') ?? '').split(',').filter((k) => /^[A-Za-z0-9_]+$/.test(k));
  return { lab: engine, view, plot: plot.length ? plot.slice(0, 4) : spec.plot };
}

export function encodeSandbox(s: SandboxState, search: URLSearchParams): URLSearchParams {
  const spec = SANDBOX_LABS[s.lab]!;
  search.set('lab', s.lab);
  const on = spec.views.filter((v) => s.view[v.key] && !v.fallback).map((v) => v.key);
  const off = spec.views.filter((v) => !s.view[v.key] && v.fallback).map((v) => v.key);
  if (on.length) search.set('view', on.join(','));
  else search.delete('view');
  if (off.length) search.set('hide', off.join(','));
  else search.delete('hide');
  const samePlot = s.plot.join(',') === spec.plot.join(',');
  if (samePlot) search.delete('plot');
  else search.set('plot', s.plot.join(','));
  return search;
}

export interface SandboxProps {
  /** Engine shown when the URL names none. */
  initial?: string;
}

export function Sandbox({ initial = 'piston-lab' }: SandboxProps) {
  // Render the lab only once the URL has been read, so the first sim starts from the link.
  const [state, setState] = useState<SandboxState | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    setState(decodeSandbox(window.location.search, initial));
  }, [initial]);

  useEffect(() => {
    if (!state) return;
    replaceQuery(encodeSandbox(state, new URLSearchParams(window.location.search)));
  }, [state]);

  if (!state) return <p className="muted">Setting up the lab…</p>;
  const spec = SANDBOX_LABS[state.lab]!;

  const switchLab = (lab: string) => {
    // Drop the old engine's parameters from the URL.
    const q = new URLSearchParams(window.location.search);
    for (const k of [...q.keys()]) if (k.startsWith(`${state.lab}.`)) q.delete(k);
    replaceQuery(q);
    const s = decodeSandbox(`?lab=${lab}`, lab);
    setState(s);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied('Link copied: it reproduces this setup.');
    } catch {
      setCopied('Copy the address bar to share this setup.');
    }
  };

  return (
    <div className="sandbox" data-testid="sandbox">
      <div className="sandbox__bar">
        <label>
          Lab{' '}
          <select
            value={state.lab}
            onChange={(e) => switchLab(e.target.value)}
            data-testid="sandbox-lab"
          >
            {ENGINES.map((id) => (
              <option key={id} value={id}>
                {SANDBOX_LABS[id]!.label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="sandbox__views">
          <legend>Show</legend>
          {spec.views.map((v) => (
            <label key={v.key}>
              <input
                type="checkbox"
                checked={state.view[v.key] ?? v.fallback}
                onChange={(e) =>
                  setState({ ...state, view: { ...state.view, [v.key]: e.target.checked } })
                }
              />{' '}
              {v.label}
            </label>
          ))}
        </fieldset>
        <button type="button" onClick={() => void copy()} data-testid="sandbox-copy">
          Copy a link to this setup
        </button>
        <span className="muted" role="status">
          {copied ?? ''}
        </span>
      </div>
      <p className="muted sandbox__blurb">{spec.blurb}</p>
      <Sim
        key={state.lab}
        id={state.lab}
        engine={state.lab}
        view={state.view}
        actions={actionsFor(state.lab)}
      />
      <ObservablePicker
        id={state.lab}
        plot={state.plot}
        onChange={(plot) => setState({ ...state, plot })}
      />
      {state.plot.map((key) => (
        <SandboxSeries key={`${state.lab}-${key}`} id={state.lab} obsKey={key} spec={spec} />
      ))}
    </div>
  );
}

/** Button actions the engines offer (paint and other argument-taking ones are left out). */
function actionsFor(engine: string): { name: string; label: string }[] {
  const def = getEngine(engine) as { actions?: Record<string, unknown> };
  const names = Object.keys(def.actions ?? {});
  const LABELS: Record<string, string> = {
    equalSpeeds: 'Equal speeds',
    hotLeft: 'Hot left half',
    markOrigin: 'Measure displacement from here',
    reverse: 'Reverse every velocity',
    removePartition: 'Remove the partition',
    moveThermometer: 'Move the thermometer',
    gather: 'Put every quantum back in A',
    allUp: 'All up',
    randomize: 'Randomise the spins',
    flipAll: 'Flip every spin',
  };
  return (
    names
      // Heat Grid's paint and equalize live in its own toolbar.
      .filter((n) => n !== 'paint' && n !== 'equalize')
      .map((name) => ({
        name,
        label:
          LABELS[name] ?? name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      }))
  );
}

function ObservablePicker({
  id,
  plot,
  onChange,
}: {
  id: string;
  plot: string[];
  onChange: (plot: string[]) => void;
}) {
  const readout = useLive(simChannel(id).readout, null);
  const keys = readout
    ? Object.keys(readout.obs).filter((k) => k !== 't' && Number.isFinite(readout.obs[k]))
    : [];
  if (!keys.length) return null;
  return (
    <fieldset className="sandbox__observables" data-testid="sandbox-observables">
      <legend>Plot against time (up to four)</legend>
      {keys.map((k) => {
        const q = getQuantity(k);
        const checked = plot.includes(k);
        return (
          <label key={k} title={q?.name}>
            <input
              type="checkbox"
              checked={checked}
              disabled={!checked && plot.length >= 4}
              onChange={(e) =>
                onChange(e.target.checked ? [...plot, k] : plot.filter((p) => p !== k))
              }
            />{' '}
            {k}
          </label>
        );
      })}
    </fieldset>
  );
}

function SandboxSeries({ id, obsKey, spec }: { id: string; obsKey: string; spec: LabSpec }) {
  const readout = useLive(simChannel(id).readout, null);
  const q = getQuantity(obsKey);
  const v = readout?.obs[obsKey];
  // Fix the unit from the first value seen, so the axis does not jump between units.
  const [unit, setUnit] = useState<string | null>(null);
  useEffect(() => {
    if (unit === null && v !== undefined && Number.isFinite(v))
      setUnit(q ? autoUnit(v, obsKey) || '1' : '1');
  }, [unit, v, q, obsKey]);
  if (unit === null) return null;
  const label = q ? q.name : obsKey;
  return (
    <TimeSeries
      bind={id}
      series={[{ key: obsKey, label }]}
      unit={unit}
      yLabel={q ? `${obsKey}: ${q.name}` : `${obsKey} (SI units)`}
      title={`${label} against time`}
      timeUnit={spec.timeUnit}
      {...(spec.timeLabel ? { timeLabel: spec.timeLabel } : {})}
      height={200}
    />
  );
}
