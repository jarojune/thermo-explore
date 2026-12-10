/**
 * Heat capacity against temperature, where equipartition fails (curriculum 3.3).
 *
 * DiatomicCurves: C_V per molecule of a diatomic ideal gas, built up from translation (3/2,
 * always), rotation (switching on near θ_rot) and vibration (near θ_vib). Classical
 * equipartition would give 7/2 at every temperature.
 *
 * SolidCurves: an element's heat capacity in the Einstein model (every atom an oscillator at
 * one frequency) and the Debye model (sound waves up to a cut-off), against temperature, and on
 * log–log axes, where Debye's T³ law is a straight line and Einstein's exponential freeze-out
 * falls far below it.
 */

import { useId, useState } from 'react';
import { statMech } from '@thermo/core';
import { Band, Curve, HLine, Line, Plot, Points, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

/**
 * Characteristic temperatures θ_rot = hcB/k_B and θ_vib = hcω_e/k_B from the spectroscopic
 * constants B and ω_e, rounded to three figures. Nuclear-spin statistics (ortho- and
 * para-hydrogen) are left out of the rotor model.
 */
export const DIATOMICS = {
  H2: { label: 'H₂', thetaRot: 87.6, thetaVib: 6330 },
  HCl: { label: 'HCl', thetaRot: 15.2, thetaVib: 4300 },
  N2: { label: 'N₂', thetaRot: 2.88, thetaVib: 3390 },
  O2: { label: 'O₂', thetaRot: 2.08, thetaVib: 2270 },
} as const;
type Gas = keyof typeof DIATOMICS;

/** Debye temperatures, K (Kittel, Introduction to Solid State Physics, Table 5.1). */
export const DEBYE_TEMPERATURES = {
  Pb: { label: 'lead', thetaD: 105 },
  Au: { label: 'gold', thetaD: 165 },
  Ag: { label: 'silver', thetaD: 225 },
  Cu: { label: 'copper', thetaD: 343 },
  Al: { label: 'aluminium', thetaD: 428 },
  Fe: { label: 'iron', thetaD: 470 },
  C: { label: 'diamond', thetaD: 2230 },
} as const;
type Element = keyof typeof DEBYE_TEMPERATURES;

/**
 * Einstein temperature that matches Debye at high temperature: the leading corrections to
 * Dulong–Petit, (1/12)(θ_E/T)² and (1/20)(θ_D/T)², agree when θ_E = √(3/5) θ_D.
 */
export const EINSTEIN_FROM_DEBYE = Math.sqrt(3 / 5);

const ROOM = 298;

export interface DiatomicCurvesProps {
  gas?: Gas;
  T?: number;
}

export function DiatomicCurves({ gas: gas0 = 'H2', T: T0 = 300 }: DiatomicCurvesProps) {
  const id = useId();
  const [gas, setGas] = useState<Gas | 'custom'>(gas0);
  const [thetaRot, setThetaRot] = useState<number>(DIATOMICS[gas0].thetaRot);
  const [thetaVib, setThetaVib] = useState<number>(DIATOMICS[gas0].thetaVib);
  const [T, setT] = useState(T0);
  const now = statMech.diatomicHeatCapacity(T, thetaRot, thetaVib);
  const cv = (t: number) => statMech.diatomicHeatCapacity(t, thetaRot, thetaVib);
  const domain = [1, 30000] as const;
  const xs = Array.from(
    { length: 241 },
    (_, i) => domain[0] * (domain[1] / domain[0]) ** (i / 240),
  );
  const parts = xs.map(cv);

  return (
    <section className="heat-capacity-curves" aria-label="Heat capacity of a diatomic gas">
      <div className="choice-row">
        <label htmlFor={`${id}-gas`}>Molecule</label>
        <select
          id={`${id}-gas`}
          value={gas}
          onChange={(e) => {
            const g = e.target.value as Gas | 'custom';
            setGas(g);
            if (g !== 'custom') {
              setThetaRot(DIATOMICS[g].thetaRot);
              setThetaVib(DIATOMICS[g].thetaVib);
            }
          }}
        >
          {(Object.keys(DIATOMICS) as Gas[]).map((g) => (
            <option key={g} value={g}>
              {DIATOMICS[g].label} (θ_rot = {DIATOMICS[g].thetaRot} K, θ_vib ={' '}
              {DIATOMICS[g].thetaVib} K)
            </option>
          ))}
          <option value="custom">Your own θ values</option>
        </select>
      </div>
      <Plot
        title={`Heat capacity per molecule of a diatomic gas with θ_rot = ${formatNumber(thetaRot, 3)} K and θ_vib = ${formatNumber(thetaVib, 3)} K, against temperature on a log scale. At ${formatNumber(T, 3)} K, C_V/Nk_B = ${formatNumber(now.total, 3)}.`}
        x={{ domain, label: 'temperature T (K)', log: true }}
        y={{ domain: [0, 4], label: 'C_V/Nk_B' }}
      >
        <Band xs={xs} lo={xs.map(() => 0)} hi={xs.map(() => 1.5)} className="cv-translation" />
        <Band
          xs={xs}
          lo={xs.map(() => 1.5)}
          hi={parts.map((p) => 1.5 + p.rotation)}
          className="cv-rotation"
        />
        <Band
          xs={xs}
          lo={parts.map((p) => 1.5 + p.rotation)}
          hi={parts.map((p) => p.total)}
          className="cv-vibration"
        />
        <Line xs={xs} ys={parts.map((p) => p.total)} className="theory" />
        <HLine y={3.5} label="equipartition: 7/2 at every T" className="cv-classical" />
        <VLine x={thetaRot} label="θ_rot" row={0} />
        <VLine x={thetaVib} label="θ_vib" row={0} />
        <Points
          data={[{ x: T, y: now.total, label: `C_V/Nk_B = ${formatNumber(now.total, 3)}` }]}
        />
      </Plot>
      <p className="muted">
        <span className="leg-swatch cv-translation" aria-hidden="true" /> translation (3/2){' '}
        <span className="leg-swatch cv-rotation" aria-hidden="true" /> rotation (→ 1){' '}
        <span className="leg-swatch cv-vibration" aria-hidden="true" /> vibration (→ 1). Each
        switches on only once <Tex tex="k_BT" /> is comparable with its level spacing.
      </p>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Temperature <Tex tex="T" />
            </>
          }
          value={T}
          min={domain[0]}
          max={domain[1]}
          log
          unit="K"
          onChange={setT}
          testId="cv-T"
        />
        <RangeControl
          label={
            <>
              Rotation <Tex tex="\theta_\text{rot}" />
            </>
          }
          value={thetaRot}
          min={1}
          max={200}
          log
          unit="K"
          onChange={(v) => {
            setGas('custom');
            setThetaRot(v);
          }}
        />
        <RangeControl
          label={
            <>
              Vibration <Tex tex="\theta_\text{vib}" />
            </>
          }
          value={thetaVib}
          min={200}
          max={10000}
          log
          unit="K"
          onChange={(v) => {
            setGas('custom');
            setThetaVib(v);
          }}
        />
      </div>
      <p className="readout" data-testid="cv-readout">
        At {formatNumber(T, 3)} K: translation 1.5 + rotation {formatNumber(now.rotation, 3)} +
        vibration {formatNumber(now.vibration, 3)} = <Tex tex="C_V/Nk_B" /> ={' '}
        <strong>{formatNumber(now.total, 3)}</strong>
        {now.total < 3.45
          ? `, short of the classical 7/2 by ${formatNumber(3.5 - now.total, 2)}.`
          : '.'}
      </p>
    </section>
  );
}

export interface SolidCurvesProps {
  element?: Element;
}

export function SolidCurves({ element: el0 = 'Cu' }: SolidCurvesProps) {
  const id = useId();
  const [el, setEl] = useState<Element>(el0);
  const thetaD = DEBYE_TEMPERATURES[el].thetaD;
  const thetaE = EINSTEIN_FROM_DEBYE * thetaD;
  const debye = (T: number) => (T > 0 ? statMech.debye(T / thetaD).heatCapacity / 3 : 0);
  const einstein = (T: number) =>
    T > 0 ? statMech.einsteinSolid3d(T / thetaE).heatCapacity / 3 : 0;
  const Tmax = Math.max(400, 1.5 * thetaD);
  const room = { debye: debye(ROOM), einstein: einstein(ROOM) };
  const lowT = 0.02 * thetaD;

  return (
    <section
      className="heat-capacity-curves"
      aria-label="Heat capacity of a solid: Einstein and Debye"
    >
      <div className="choice-row">
        <label htmlFor={`${id}-el`}>Element</label>
        <select id={`${id}-el`} value={el} onChange={(e) => setEl(e.target.value as Element)}>
          {(Object.keys(DEBYE_TEMPERATURES) as Element[]).map((k) => (
            <option key={k} value={k}>
              {DEBYE_TEMPERATURES[k].label} (θ_D = {DEBYE_TEMPERATURES[k].thetaD} K)
            </option>
          ))}
        </select>
      </div>
      <div className="level-editor__plots">
        <Plot
          title={`Heat capacity of ${DEBYE_TEMPERATURES[el].label} as a fraction of Dulong–Petit (3Nk_B) against temperature: Debye model with θ_D = ${thetaD} K and Einstein model with θ_E = ${formatNumber(thetaE, 3)} K.`}
          x={{ domain: [0, Tmax], label: 'temperature T (K)' }}
          y={{ domain: [0, 1.1], label: 'C/3Nk_B' }}
          width={320}
          height={240}
        >
          <HLine y={1} label="Dulong–Petit" className="cv-classical" />
          <Curve f={debye} samples={200} className="theory" />
          <Curve f={einstein} samples={200} className="theory-alt" />
          <VLine x={ROOM} label="room temperature" />
          <Points
            data={[
              {
                x: ROOM,
                y: room.debye,
                label: `Debye at ${ROOM} K: ${formatNumber(room.debye, 3)}`,
              },
            ]}
          />
        </Plot>
        <Plot
          title={`The same on log–log axes, against T/θ_D: Debye follows the T³ law at low temperature; Einstein falls exponentially.`}
          x={{ domain: [0.005, 2], label: 'T/θ_D', log: true }}
          y={{ domain: [1e-7, 2], label: 'C/3Nk_B', log: true }}
          width={320}
          height={240}
        >
          <Curve f={(t) => debye(t * thetaD)} samples={200} className="theory" />
          <Curve f={(t) => einstein(t * thetaD)} samples={200} className="theory-alt" />
          <Curve f={(t) => statMech.debyeT3(t) / 3} samples={50} className="cv-t3" />
        </Plot>
      </div>
      <p className="muted">
        Solid line: Debye. Dashed: Einstein, with <Tex tex="\theta_E = \sqrt{3/5}\,\theta_D" /> so
        the two agree at high temperature. Dotted (right): Debye's{' '}
        <Tex tex="C = \tfrac{12\pi^4}{5} N k_B (T/\theta_D)^3" />.
      </p>
      <p className="readout" data-testid="solid-readout">
        {DEBYE_TEMPERATURES[el].label[0]!.toUpperCase() + DEBYE_TEMPERATURES[el].label.slice(1)} at{' '}
        {ROOM} K: <Tex tex="T/\theta_D" /> = {formatNumber(ROOM / thetaD, 3)}, so{' '}
        <Tex tex="C/3Nk_B" /> = <strong>{formatNumber(room.debye, 3)}</strong> (Debye) or{' '}
        {formatNumber(room.einstein, 3)} (Einstein). At {formatNumber(lowT, 3)} K (
        <Tex tex="0.02\,\theta_D" />) the models differ by a factor of{' '}
        {formatNumber(debye(lowT) / einstein(lowT), 2)}: the T³ law (
        {formatNumber(statMech.debyeT3(0.02) / 3, 3)}) against Einstein's{' '}
        {formatNumber(einstein(lowT), 2)}.
      </p>
    </section>
  );
}
