/**
 * Einstein solid heat capacity and entropy against temperature (curriculum 2.8, third law).
 * Both vanish as T → 0 because the quanta freeze out: with energy ε per quantum, an
 * oscillator below θ_E = ε/k_B almost never holds even one. At high T the heat capacity
 * approaches k_B per oscillator (Dulong–Petit). A table of successive halvings of T shows the
 * entropy falling ever faster without reaching zero in any finite number of steps.
 */

import { useId, useState } from 'react';
import { constants, einsteinSolid } from '@thermo/core';
import { Curve, HLine, Line, Plot, Points } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';

const EV = 1.602_176_634e-19;
const k_B = constants.k_B.value;

export interface EinsteinCurvesProps {
  /** Quantum size, meV (default 10 meV, θ_E ≈ 116 K). */
  epsMeV?: number;
  /** Starting temperature, K. */
  T?: number;
}

export function EinsteinCurves({ epsMeV: eps0 = 10, T: T0 = 150 }: EinsteinCurvesProps) {
  const id = useId();
  const [eps, setEps] = useState(eps0);
  const [T, setT] = useState(T0);
  const theta = (eps * 1e-3 * EV) / k_B;
  const props = (temp: number) => einsteinSolid.einsteinProperties(temp / theta);
  const now = props(T);
  const Tmax = 600;
  const halvings = Array.from({ length: 7 }, (_, k) => T / 2 ** k);

  return (
    <section className="einstein-curves" aria-label="Einstein solid heat capacity and entropy">
      <Plot
        title={`Heat capacity and entropy per oscillator of an Einstein solid with θ_E = ${formatNumber(theta, 3)} K, against temperature. At ${T} K: C/Nk_B = ${formatNumber(now.heatCapacity, 3)}, S/Nk_B = ${formatNumber(now.entropy, 3)}.`}
        x={{ domain: [0, Tmax], label: 'temperature T (K)' }}
        y={{ domain: [0, 3], label: 'per oscillator, in units of k_B' }}
      >
        <HLine y={1} label="Dulong–Petit: C → k_B per oscillator" className="einstein-dp" />
        <Curve
          f={(x) => (x <= 0 ? 0 : props(x).heatCapacity)}
          className="einstein-c"
          samples={240}
        />
        <Curve f={(x) => (x <= 0 ? 0 : props(x).entropy)} className="einstein-s" samples={240} />
        <Line xs={[theta, theta]} ys={[0, 3]} className="einstein-theta" />
        <Points
          className="einstein-now"
          data={[
            { x: T, y: now.heatCapacity, label: `C/Nk_B = ${formatNumber(now.heatCapacity, 3)}` },
            { x: T, y: now.entropy, label: `S/Nk_B = ${formatNumber(now.entropy, 3)}` },
          ]}
        />
      </Plot>
      <p className="muted">
        <span className="leg-swatch swatch-c" aria-hidden="true" /> heat capacity{' '}
        <Tex tex="C/Nk_B" /> <span className="leg-swatch swatch-s" aria-hidden="true" /> entropy{' '}
        <Tex tex="S/Nk_B" />. Dashed line: <Tex tex="\theta_E = \varepsilon/k_B" />.
      </p>
      <div className="param-controls">
        <div className="param-control">
          <label htmlFor={`${id}-T`}>
            Temperature <Tex tex="T" />
          </label>
          <input
            id={`${id}-T`}
            type="range"
            min={1}
            max={Tmax}
            step={1}
            value={T}
            aria-valuetext={`${T} K`}
            onChange={(e) => setT(Number(e.target.value))}
          />
          <span className="param-control__value">
            <output>{T}</output> <span className="unit">K</span>
          </span>
        </div>
        <div className="param-control">
          <label htmlFor={`${id}-eps`}>
            Quantum <Tex tex="\varepsilon" />
          </label>
          <input
            id={`${id}-eps`}
            type="range"
            min={1}
            max={50}
            step={1}
            value={eps}
            aria-valuetext={`${eps} meV`}
            onChange={(e) => setEps(Number(e.target.value))}
          />
          <span className="param-control__value">
            <output>{eps}</output> <span className="unit">meV</span>
          </span>
        </div>
      </div>
      <p className="readout" data-testid="einstein-readout">
        <Tex tex="\theta_E" /> = {formatNumber(theta, 4)} K. At {T} K each oscillator holds{' '}
        {formatNumber(now.energy, 3)} quanta on average; <Tex tex="C/Nk_B" /> ={' '}
        <strong>{formatNumber(now.heatCapacity, 3)}</strong>, <Tex tex="S/Nk_B" /> ={' '}
        <strong>{formatNumber(now.entropy, 3)}</strong>.
      </p>
      <table className="leg-table" data-testid="halvings">
        <caption>
          Cooling by halves from {T} K: the entropy falls ever faster, but never to zero
        </caption>
        <thead>
          <tr>
            <th scope="col">Step</th>
            <th scope="col">T (K)</th>
            <th scope="col">
              <Tex tex="S/Nk_B" />
            </th>
            <th scope="col">quanta per oscillator</th>
          </tr>
        </thead>
        <tbody>
          {halvings.map((temp, k) => {
            const p = props(temp);
            return (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td className="num">{formatNumber(temp, 3)}</td>
                <td className="num">{formatNumber(p.entropy, 3)}</td>
                <td className="num">{formatNumber(p.energy, 3)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
