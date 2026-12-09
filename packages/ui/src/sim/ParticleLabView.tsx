/** Particle Lab view: the box, a thermometer and a manometer (architecture §4.1). */

import { fromSI, particleLabPressureTheory } from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { ParticleCanvas } from '../viz/ParticleCanvas';
import { Gauge } from '../viz/Gauges';
import { autoUnit, formatMeasurement, formatQuantity } from '../format';
import type { ViewProps } from './view-props';
import { useLive } from '../hooks';

export function ParticleLabView({ sim, id }: ViewProps) {
  const ch = simChannel(id);
  const params = useLive(ch.params, {});
  const readout = useLive(ch.readout, null);
  const T = readout?.averages.T;
  const P = readout?.averages.P2;
  const A = readout?.obs.A;
  const N = params.N ?? 0;
  const theory = T && A ? particleLabPressureTheory({ N, T: T.mean, A }) : null;
  const pUnit = autoUnit(theory?.ideal ?? P?.mean ?? 1e-3, 'P2');
  const p = (x: number) => fromSI(x, pUnit);
  const pMax = theory ? p(theory.corrected) * 1.6 : P ? p(P.mean) * 1.6 : 1;

  const label = `Particle Lab: ${N} particles in a box at about ${
    T ? Math.round(T.mean) : Math.round(params.T ?? 0)
  } K. Colour shows speed.`;

  return (
    <div className="particle-lab">
      <ParticleCanvas sim={sim} label={label} />
      <div className="instruments">
        <Gauge
          label="Thermometer"
          className="thermometer"
          value={T ? T.mean : null}
          error={T?.stderr}
          min={0}
          max={1300}
          marks={params.T ? [{ value: params.T, label: 'set', className: 'mark-set' }] : []}
          readout={T ? formatMeasurement(T.mean, T.stderr, 'T', 'K') : '—'}
        />
        <Gauge
          label="Manometer (2D pressure)"
          className="manometer"
          value={P ? p(P.mean) : null}
          error={P && Number.isFinite(P.stderr) ? p(P.mean + P.stderr) - p(P.mean) : undefined}
          min={0}
          max={pMax}
          marks={
            theory
              ? [
                  { value: p(theory.ideal), label: 'NkT/A', className: 'mark-ideal' },
                  { value: p(theory.corrected), label: '+disk size', className: 'mark-corrected' },
                ]
              : []
          }
          readout={
            P
              ? Number.isFinite(P.stderr)
                ? formatMeasurement(P.mean, P.stderr, 'P2', pUnit)
                : formatQuantity(P.mean, 'P2', pUnit)
              : 'measuring…'
          }
        />
      </div>
    </div>
  );
}
