/**
 * Level-diagram editor (curriculum 3.2): draw a set of energy levels with degeneracies, and see
 * the partition function Z = Σ g e^{−E/kT} and everything that follows from it — the
 * populations, ⟨E⟩, C, S and F — at any temperature, with ⟨E⟩ and C against temperature.
 *
 * Levels can be dragged up and down, moved with the arrow keys, or typed into the table. The
 * readout checks ⟨E⟩ = −∂ln Z/∂β by a finite difference, and for a two-level system or an
 * evenly spaced ladder overlays the closed forms.
 */

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { statMech } from '@thermo/core';
import { Curve, Plot, Points, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

interface EditLevel {
  key: number;
  E: number;
  g: number;
}

type Preset = 'two-level' | 'three-level' | 'ladder' | 'degenerate' | 'rotor';

const PRESETS: Record<Preset, { label: string; levels: { E: number; g: number }[] }> = {
  'two-level': {
    label: 'Two levels',
    levels: [
      { E: 0, g: 1 },
      { E: 1, g: 1 },
    ],
  },
  'three-level': {
    label: 'Three levels',
    levels: [
      { E: 0, g: 1 },
      { E: 1, g: 1 },
      { E: 2.5, g: 1 },
    ],
  },
  ladder: {
    label: 'Oscillator ladder (12 rungs)',
    levels: Array.from({ length: 12 }, (_, n) => ({ E: n, g: 1 })),
  },
  degenerate: {
    label: 'Degenerate upper level (g = 3)',
    levels: [
      { E: 0, g: 1 },
      { E: 1, g: 3 },
    ],
  },
  rotor: {
    label: 'Rotor: l(l+1), g = 2l + 1',
    levels: Array.from({ length: 5 }, (_, l) => ({ E: (l * (l + 1)) / 2, g: 2 * l + 1 })),
  },
};

const KT_MIN = 0.05;
const KT_MAX = 20;
const DIAGRAM_W = 300;
const DIAGRAM_H = 280;
const G_MAX = 9;

let nextKey = 1;
const withKeys = (ls: { E: number; g: number }[]): EditLevel[] =>
  ls.map((l) => ({ ...l, key: nextKey++ }));
const snap = (E: number) => Math.round(E * 20) / 20;

/** Closed form to overlay, when the levels have one. */
function closedForm(levels: readonly EditLevel[]) {
  const sorted = [...levels].sort((a, b) => a.E - b.E);
  if (sorted.length < 2 || sorted.some((l) => l.g !== 1)) return null;
  const E0 = sorted[0]!.E;
  const gap = sorted[1]!.E - E0;
  if (!(gap > 0)) return null;
  if (sorted.length === 2) {
    return {
      name: 'two-level closed form',
      energy: (kT: number) => E0 + gap * statMech.twoLevel(kT / gap).energy,
      heat: (kT: number) => statMech.twoLevel(kT / gap).heatCapacity,
    };
  }
  const even = sorted.every((l, i) => Math.abs(l.E - E0 - i * gap) < 1e-9);
  if (!even) return null;
  return {
    name: 'infinite ladder (harmonic oscillator)',
    energy: (kT: number) => E0 + gap * statMech.oscillator(kT / gap).energy,
    heat: (kT: number) => statMech.oscillator(kT / gap).heatCapacity,
  };
}

export interface LevelDiagramEditorProps {
  initial?: Preset;
  /** Starting k_BT, in the same unit as the energies (default 1). */
  kT?: number;
}

export function LevelDiagramEditor({
  initial = 'two-level',
  kT: kT0 = 1,
}: LevelDiagramEditorProps) {
  const id = useId();
  const [levels, setLevels] = useState<EditLevel[]>(() => withKeys(PRESETS[initial].levels));
  const [preset, setPreset] = useState<Preset | 'custom'>(initial);
  const [kT, setKT] = useState(kT0);
  const drag = useRef<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const spec = levels.map(({ E, g }) => ({ E, g }));
  const c = statMech.canonical(spec, kT);
  // ⟨E⟩ = −∂ln Z/∂β, by a centred difference in β = 1/kT.
  const beta = 1 / kT;
  const hb = 1e-4 * beta;
  const dlnZ =
    -(
      statMech.canonical(spec, 1 / (beta + hb)).lnZ - statMech.canonical(spec, 1 / (beta - hb)).lnZ
    ) /
    (2 * hb);
  const exact = closedForm(levels);

  const Es = levels.map((l) => l.E);
  const lo = Math.min(0, ...Es) - 0.4;
  const hi = Math.max(1, ...Es) + 0.4;
  const yOf = (E: number) => 16 + ((hi - E) / (hi - lo)) * (DIAGRAM_H - 32);
  const eOf = (py: number) => hi - ((py - 16) / (DIAGRAM_H - 32)) * (hi - lo);

  const update = (key: number, change: Partial<EditLevel>) => {
    setPreset('custom');
    setLevels((ls) => ls.map((l) => (l.key === key ? { ...l, ...change } : l)));
  };
  const remove = (key: number) => {
    setPreset('custom');
    setLevels((ls) => (ls.length > 1 ? ls.filter((l) => l.key !== key) : ls));
  };
  const add = () => {
    setPreset('custom');
    setLevels((ls) => [
      ...ls,
      { key: nextKey++, E: snap(Math.max(...ls.map((l) => l.E)) + 1), g: 1 },
    ]);
  };
  const choose = (p: Preset) => {
    setPreset(p);
    setLevels(withKeys(PRESETS[p].levels));
  };

  const pointerE = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    return snap(eOf(((e.clientY - box.top) / box.height) * DIAGRAM_H));
  };
  const onKey = (l: EditLevel) => (e: KeyboardEvent) => {
    const d = e.shiftKey ? 1 : 0.05;
    if (e.key === 'ArrowUp') update(l.key, { E: snap(l.E + d) });
    else if (e.key === 'ArrowDown') update(l.key, { E: snap(l.E - d) });
    else if (e.key === 'Delete' || e.key === 'Backspace') remove(l.key);
    else return;
    e.preventDefault();
  };

  const maxPop = Math.max(...c.populations);
  const eMax = Math.max(...Es);
  const kTs = [KT_MIN, KT_MAX] as const;
  let peakC = 1;
  for (let i = 0; i <= 80; i++) {
    const t = KT_MIN * (KT_MAX / KT_MIN) ** (i / 80);
    peakC = Math.max(peakC, statMech.canonical(spec, t).heatCapacity);
  }

  return (
    <section className="level-editor" aria-label="Energy level diagram and partition function">
      <div className="choice-row">
        <label htmlFor={`${id}-preset`}>Start from</label>
        <select
          id={`${id}-preset`}
          value={preset}
          onChange={(e) => e.target.value !== 'custom' && choose(e.target.value as Preset)}
        >
          {(Object.keys(PRESETS) as Preset[]).map((p) => (
            <option key={p} value={p}>
              {PRESETS[p].label}
            </option>
          ))}
          <option value="custom" disabled>
            Your own levels
          </option>
        </select>
      </div>
      <div className="level-editor__body">
        <svg
          ref={svg}
          className="level-editor__diagram"
          viewBox={`0 0 ${DIAGRAM_W} ${DIAGRAM_H}`}
          role="group"
          aria-label={`Level diagram: ${levels.length} levels. Drag a level, or focus it and use the arrow keys (Shift for whole units). Bars show each level's population at k_BT = ${formatNumber(kT, 3)}.`}
          onPointerMove={(e) => {
            if (drag.current !== null) update(drag.current, { E: pointerE(e) });
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
          data-testid="level-diagram"
        >
          <line className="level-editor__axis" x1={30} x2={30} y1={8} y2={DIAGRAM_H - 8} />
          <text className="level-editor__axis-label" x={4} y={14}>
            E
          </text>
          {levels.map((l, i) => {
            const y = yOf(l.E);
            const p = c.populations[i]!;
            const segW = 90 / Math.max(l.g, 1);
            return (
              <g
                key={l.key}
                className="level-editor__level"
                tabIndex={0}
                role="slider"
                aria-label={`Level ${i + 1}, degeneracy ${l.g}`}
                aria-valuenow={l.E}
                aria-valuetext={`E = ${formatNumber(l.E, 3)}, population ${formatNumber(p, 3)}`}
                onKeyDown={onKey(l)}
                onPointerDown={(e) => {
                  drag.current = l.key;
                  (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                }}
              >
                <rect x={36} y={y - 8} width={110} height={16} className="level-editor__hit" />
                {Array.from({ length: l.g }, (_, k) => (
                  <line
                    key={k}
                    x1={40 + k * segW + 1}
                    x2={40 + (k + 1) * segW - 2}
                    y1={y}
                    y2={y}
                    className="level-editor__line"
                  />
                ))}
                <rect
                  x={150}
                  y={y - 5}
                  width={maxPop > 0 ? (p / maxPop) * 100 : 0}
                  height={10}
                  className="level-editor__pop"
                />
                <text x={256} y={y + 4} className="level-editor__p">
                  {formatNumber(p, 2)}
                </text>
              </g>
            );
          })}
        </svg>
        <table className="leg-table level-editor__table">
          <caption>Levels (energies in any one unit; k_BT in the same unit)</caption>
          <thead>
            <tr>
              <th scope="col">E</th>
              <th scope="col">g</th>
              <th scope="col">population</th>
              <th scope="col">
                <span className="visually-hidden">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {levels.map((l, i) => (
              <tr key={l.key}>
                <td>
                  <input
                    type="number"
                    step={0.05}
                    value={l.E}
                    aria-label={`Energy of level ${i + 1}`}
                    onChange={(e) =>
                      Number.isFinite(e.target.valueAsNumber) &&
                      update(l.key, { E: e.target.valueAsNumber })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={1}
                    max={G_MAX}
                    step={1}
                    value={l.g}
                    aria-label={`Degeneracy of level ${i + 1}`}
                    onChange={(e) => {
                      const g = Math.round(e.target.valueAsNumber);
                      if (g >= 1 && g <= G_MAX) update(l.key, { g });
                    }}
                  />
                </td>
                <td className="num">{formatNumber(c.populations[i]!, 3)}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => remove(l.key)}
                    disabled={levels.length === 1}
                    aria-label={`Remove level ${i + 1}`}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={add} disabled={levels.length >= 16}>
        Add a level
      </button>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Temperature <Tex tex="k_BT" />
            </>
          }
          value={kT}
          min={KT_MIN}
          max={KT_MAX}
          log
          onChange={setKT}
          testId="level-kT"
        />
      </div>
      <p className="readout" data-testid="level-readout">
        At <Tex tex="k_BT" /> = {formatNumber(kT, 3)}: <Tex tex="Z" /> ={' '}
        <strong>{formatNumber(c.Z, 4)}</strong>, <Tex tex="\langle E\rangle" /> ={' '}
        <strong>{formatNumber(c.energy, 4)}</strong> (and{' '}
        <Tex tex="-\partial \ln Z/\partial\beta" /> by finite difference = {formatNumber(dlnZ, 4)}),{' '}
        <Tex tex="C/k_B" /> = <strong>{formatNumber(c.heatCapacity, 3)}</strong>,{' '}
        <Tex tex="S/k_B" /> = <strong>{formatNumber(c.entropy, 3)}</strong>,{' '}
        <Tex tex="F = -k_BT\ln Z" /> = {formatNumber(c.free, 4)}.
      </p>
      <div className="level-editor__plots">
        <Plot
          title={`Mean energy against temperature for these levels${exact ? `, with the ${exact.name} (dashed)` : ''}.`}
          x={{ domain: kTs, label: 'k_BT', log: true }}
          y={{ domain: [Math.min(0, ...Es), Math.max(eMax, 1)], label: '⟨E⟩' }}
          width={320}
          height={220}
        >
          <Curve f={(t) => statMech.canonical(spec, t).energy} samples={160} className="theory" />
          {exact && <Curve f={exact.energy} samples={160} className="theory-alt" />}
          <VLine x={kT} />
          <Points data={[{ x: kT, y: c.energy, label: `⟨E⟩ = ${formatNumber(c.energy, 3)}` }]} />
        </Plot>
        <Plot
          title={`Heat capacity against temperature for these levels${exact ? `, with the ${exact.name} (dashed)` : ''}.`}
          x={{ domain: kTs, label: 'k_BT', log: true }}
          y={{ domain: [0, peakC * 1.15], label: 'C/k_B' }}
          width={320}
          height={220}
        >
          <Curve
            f={(t) => statMech.canonical(spec, t).heatCapacity}
            samples={200}
            className="theory"
          />
          {exact && <Curve f={exact.heat} samples={200} className="theory-alt" />}
          <VLine x={kT} />
          <Points
            data={[
              { x: kT, y: c.heatCapacity, label: `C/k_B = ${formatNumber(c.heatCapacity, 3)}` },
            ]}
          />
        </Plot>
      </div>
      <p className="muted">
        A system with a few levels has a heat capacity peak (the Schottky anomaly) where{' '}
        <Tex tex="k_BT" /> is near the gaps, and none at high temperature: once every level is
        equally filled, it cannot absorb more energy. The oscillator ladder here stops at 12 rungs,
        so at high temperature it departs from the infinite ladder.
      </p>
    </section>
  );
}
