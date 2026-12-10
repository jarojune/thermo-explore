/**
 * Black-body spectrum (curriculum 5.3): Planck's spectral exitance at temperature T against
 * wavelength, with the classical Rayleigh–Jeans law that diverges at short wavelengths (the
 * ultraviolet catastrophe), the visible band shaded, Wien's peak marked and the colour of the
 * glow. The area under the curve is integrated numerically on the spot and compared with σT⁴.
 */

import { useMemo, useState } from 'react';
import { adaptiveSimpson, constants, heatTransfer } from '@thermo/core';
import { Area, Curve, Plot, VLine } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const UM = 1e-6;
const X_DOMAIN = [0.1, 100] as const;
const PRESETS = [
  { label: 'Room (300 K)', T: 300 },
  { label: 'Stove ring (900 K)', T: 900 },
  { label: 'Candle (1900 K)', T: 1900 },
  { label: 'Filament bulb (2800 K)', T: 2800 },
  { label: 'Sun (5772 K)', T: 5772 },
  { label: 'Rigel (12 000 K)', T: 12_000 },
];

/** Spectral exitance in W/(m²·µm) at λ in µm. */
const M = (lum: number, T: number) => heatTransfer.planckExitance(lum * UM, T) * UM;
/** Rayleigh–Jeans: 2πckT/λ⁴, W/(m²·µm). */
const RJ = (lum: number, T: number) =>
  ((2 * Math.PI * constants.c.value * constants.k_B.value * T) / (lum * UM) ** 4) * UM;

export interface PlanckExplorerProps {
  T?: number;
}

export function PlanckExplorer({ T: T0 = 5772 }: PlanckExplorerProps) {
  const [T, setT] = useState(T0);
  const lp = heatTransfer.peakWavelength(T) / UM;
  const peak = M(lp, T);
  const colour = heatTransfer.blackbodyColor(T);
  const exact = heatTransfer.blackbodyExitance(T);
  // ∫ M_λ dλ in ln λ, from λ_max/50 to 2000 λ_max: the tails hold < 1e-9 of the total.
  const numeric = useMemo(
    () =>
      adaptiveSimpson(
        (u) => {
          const l = lp * Math.exp(u);
          return M(l, T) * l;
        },
        Math.log(1 / 50),
        Math.log(2000),
        1e-10 * exact,
      ),
    [T, lp, exact],
  );
  const visible = heatTransfer.bandFractionBetween(380e-9, 750e-9, T);
  const band = useMemo(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= 60; i++) {
      const l = 0.38 + (0.37 * i) / 60;
      xs.push(l);
      ys.push(M(l, T));
    }
    return { xs: [...xs, 0.75, 0.38], ys: [...ys, 0, 0] };
  }, [T]);

  return (
    <section className="planck-explorer" aria-label="Black-body spectrum">
      <Plot
        title={`Planck spectrum of a black body at ${formatNumber(T, 4)} K: power per unit area per micrometre of wavelength, peaking at ${formatNumber(lp, 3)} µm, with the classical Rayleigh–Jeans law for comparison and the visible band shaded.`}
        x={{ domain: X_DOMAIN, label: 'wavelength λ (µm)', log: true }}
        y={{
          domain: [0, 1.25 * peak],
          label: 'M_λ (W/(m²·µm))',
          format: (v) => formatNumber(v, 2),
        }}
      >
        <Area xs={band.xs} ys={band.ys} className="visible-band" />
        <Curve f={(l) => RJ(l, T)} samples={200} className="ideal-dashed" />
        <Curve f={(l) => M(l, T)} samples={300} className="theory" />
        <VLine x={lp} label="λ_max" row={0} />
      </Plot>
      <p className="muted">
        Solid: Planck. Dashed: the classical Rayleigh–Jeans law{' '}
        <Tex tex="M_\lambda = 2\pi c k_B T/\lambda^4" />, which agrees at long wavelengths and blows
        up at short ones. Shaded: visible light, 380–750 nm.
      </p>
      <div className="choice-row planck-presets" role="group" aria-label="Examples">
        {PRESETS.map((p) => (
          <button key={p.T} type="button" onClick={() => setT(p.T)} aria-pressed={T === p.T}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Temperature <Tex tex="T" />
            </>
          }
          value={T}
          min={200}
          max={25_000}
          log
          unit="K"
          sig={4}
          onChange={setT}
          testId="planck-T"
        />
      </div>
      <div className="planck-glow">
        <span
          className="planck-swatch"
          style={{ background: colour.hex }}
          data-testid="planck-swatch"
          aria-hidden="true"
        />
        <p className="readout" data-testid="planck-readout">
          Peak at <Tex tex="\lambda_\text{max} = b/T" /> = <strong>{formatNumber(lp, 3)} µm</strong>
          . Area under the curve, integrated numerically: {formatNumber(numeric / 1e3, 6)} kW/m²;{' '}
          <Tex tex="\sigma T^4" /> = {formatNumber(exact / 1e3, 6)} kW/m² (they differ by{' '}
          {formatNumber(Math.abs(numeric / exact - 1), 2)}). Visible share:{' '}
          {formatNumber(100 * visible, 3)} %. Colour of the glow (brightness aside): {colour.hex}
          {T < 800 ? ', though too faint to see: almost all of it is infrared' : ''}.
        </p>
      </div>
    </section>
  );
}
