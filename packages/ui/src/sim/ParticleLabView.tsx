/**
 * Particle Lab view (architecture §4.1): the box, a thermometer and a manometer, plus display
 * toggles (velocity arrows, follow one particle).
 *
 * Options (from <Sim view={…}>): arrows, track, flashes (booleans: initial display state),
 * toggles (show the arrow/track checkboxes, default true), virial (also show the bulk-route
 * pressure under the manometer), compressibility (show Z = PA/(Nk_BT) with its second-virial
 * prediction; the prediction follows the Lennard-Jones B₂ when attraction is on).
 */

import { useState } from 'react';
import { WALLS, fromSI, particleLabPressureTheory } from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { ParticleCanvas } from '../viz/ParticleCanvas';
import { Gauge } from '../viz/Gauges';
import { autoUnit, formatMeasurement, formatQuantity } from '../format';
import type { ViewProps } from './view-props';
import { useLive } from '../hooks';

const WALL_TEXT: Record<number, string> = {
  [WALLS.reflecting]: 'reflecting walls',
  [WALLS.thermal]: 'thermal walls',
  [WALLS.periodic]: 'no walls (periodic edges)',
};

export function ParticleLabView({ sim, id, options = {} }: ViewProps) {
  const ch = simChannel(id);
  const params = useLive(ch.params, {});
  const readout = useLive(ch.readout, null);
  const [arrows, setArrows] = useState(options.arrows === true);
  const [track, setTrack] = useState(options.track === true);
  const T = readout?.averages.T;
  const P = readout?.averages.P2;
  const Pvir = readout?.averages.P2vir;
  const A = readout?.obs.A;
  const d = readout?.obs.d;
  const N = params.N ?? 0;
  const walls = params.walls ?? WALLS.reflecting;
  const attraction = (params.attraction ?? 0) >= 0.5;
  const theory =
    T && A ? particleLabPressureTheory({ N, T: T.mean, A, attraction, ...(d ? { d } : {}) }) : null;
  // Compressibility factor: measured pressure over the ideal-gas pressure at the measured T.
  const Z = P && theory ? { mean: P.mean / theory.ideal, stderr: P.stderr / theory.ideal } : null;
  const pUnit = autoUnit(theory?.ideal ?? P?.mean ?? 1e-3, 'P2');
  const p = (x: number) => fromSI(x, pUnit);
  // A cold, clustering gas can make the second-virial prediction small or even negative: scale
  // the gauge to whichever of the ideal, corrected and measured pressures is largest.
  const pMax = p(Math.max(theory?.ideal ?? 0, theory?.corrected ?? 0, P?.mean ?? 0)) * 1.6 || 1;

  const label =
    `Particle Lab: ${N} particles at about ${
      T ? Math.round(T.mean) : Math.round(params.T ?? 0)
    } K, ${WALL_TEXT[walls] ?? ''}${attraction ? ', particles attract' : ''}. Colour shows speed.` +
    (arrows ? ' Arrows show velocities.' : '') +
    (track ? ' One particle is circled, with its recent path.' : '');

  const tMarks = [];
  if (params.T) tMarks.push({ value: params.T, label: 'set', className: 'mark-set' });
  if (walls === WALLS.thermal && params.Tw)
    tMarks.push({ value: params.Tw, label: 'walls', className: 'mark-corrected' });

  const fmtP = (a: { mean: number; stderr: number }) =>
    Number.isFinite(a.stderr)
      ? formatMeasurement(a.mean, a.stderr, 'P2', pUnit)
      : formatQuantity(a.mean, 'P2', pUnit);

  return (
    <div className="particle-lab">
      <div>
        <ParticleCanvas
          sim={sim}
          label={label}
          arrows={arrows}
          track={track}
          flashes={options.flashes !== false}
        />
        {options.toggles !== false && (
          <div className="view-toggles">
            <label>
              <input
                type="checkbox"
                checked={arrows}
                onChange={(e) => setArrows(e.target.checked)}
              />{' '}
              Velocity arrows
            </label>
            <label>
              <input type="checkbox" checked={track} onChange={(e) => setTrack(e.target.checked)} />{' '}
              Follow one particle
            </label>
          </div>
        )}
      </div>
      <div className="instruments">
        <Gauge
          label="Thermometer"
          className="thermometer"
          value={T ? T.mean : null}
          error={T?.stderr}
          min={0}
          max={1300}
          marks={tMarks}
          readout={T ? formatMeasurement(T.mean, T.stderr, 'T', 'K') : '—'}
        />
        <Gauge
          label={
            walls === WALLS.periodic
              ? 'Pressure (no walls: virial route)'
              : 'Manometer (2D pressure on the walls)'
          }
          className="manometer"
          value={P ? p(P.mean) : null}
          error={P && Number.isFinite(P.stderr) ? p(P.mean + P.stderr) - p(P.mean) : undefined}
          min={0}
          max={pMax}
          marks={
            theory
              ? [
                  { value: p(theory.ideal), label: 'NkT/A', className: 'mark-ideal' },
                  ...(theory.corrected > 0
                    ? [
                        {
                          value: p(theory.corrected),
                          label: attraction ? '+B₂ (LJ)' : '+disk size',
                          className: 'mark-corrected',
                        },
                      ]
                    : []),
                ]
              : []
          }
          readout={P ? fmtP(P) : 'measuring…'}
        />
        {options.virial === true && walls !== WALLS.periodic && (
          <p className="instrument-note" data-testid="virial-readout">
            Bulk (virial) route: {Pvir ? fmtP(Pvir) : 'measuring…'}
          </p>
        )}
        {options.compressibility === true && (
          <p className="instrument-note" data-testid="compressibility-readout">
            Compressibility Z = PA/(Nk<sub>B</sub>T):{' '}
            {Z
              ? `${Number.isFinite(Z.stderr) ? formatMeasurement(Z.mean, Z.stderr, 'Zc', '1') : Z.mean.toFixed(3)}`
              : 'measuring…'}
            {theory && (
              <>
                {' '}
                (second-virial prediction {(theory.corrected / theory.ideal).toFixed(3)}; ideal gas
                1)
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
