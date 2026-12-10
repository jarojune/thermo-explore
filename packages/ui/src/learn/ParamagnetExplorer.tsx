/**
 * Two-state paramagnet by exact counting (curriculum 3.4): N spins in a field B, N↑ along it.
 * The energy is U = −μB(N↑ − N↓), the multiplicity Ω = C(N, N↑), and the temperature comes from
 * the slope of the entropy, 1/T = ∂S/∂U. Past the midpoint (more spins against the field than
 * along it) S falls as U rises, so T is negative: hotter than any positive temperature, since
 * such a system gives energy to anything at positive T it touches.
 *
 * A second plot shows the canonical magnetization M = Nμ tanh(μB/k_BT) and Curie's law
 * M ≈ Nμ²B/k_BT, valid when μB ≪ k_BT.
 */

import { useState } from 'react';
import { lnBinomial, statMech } from '@thermo/core';
import { Band, Curve, HLine, Line, Plot, Points } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

const T_CLIP = 12;

export interface ParamagnetExplorerProps {
  N?: number;
  Nup?: number;
}

function temperatureText(t: number): string {
  if (Number.isNaN(t)) return 'undefined (no neighbouring state on one side)';
  if (!Number.isFinite(t)) return '±∞ (S is at its peak)';
  return `${formatNumber(t, 3)} μB/k_B`;
}

export function ParamagnetExplorer({ N: N0 = 100, Nup: up0 = 70 }: ParamagnetExplorerProps) {
  const [N, setN] = useState(N0);
  const [Nup, setNup] = useState(up0);
  const up = Math.min(Nup, N);
  const st = statMech.paramagnetState(N, up);
  const ks = Array.from({ length: N + 1 }, (_, k) => k);
  // Energy per spin in units of μB: −(2N↑ − N)/N, from +1 (all against) to −1 (all along).
  const u = (k: number) => -(2 * k - N) / N;
  const S = ks.map((k) => lnBinomial(N, k));
  const Smax = Math.max(...S);
  const temps = ks.map((k) => statMech.paramagnetState(N, k).temperature);
  // Tangent to S(U) at the current state: slope dS/dU = 1/k_BT per μB, in per-spin units N/T.
  const slope = Number.isFinite(st.temperature) ? N / st.temperature : 0;
  const u0 = u(up);
  const S0 = st.lnOmega;
  const half = 0.25;
  const negative = st.temperature < 0;

  return (
    <section
      className="paramagnet-explorer"
      aria-label="Two-state paramagnet: entropy and temperature"
    >
      <div className="param-controls">
        <RangeControl
          label="Spins N"
          value={N}
          min={10}
          max={400}
          step={2}
          sig={3}
          format={(v) => String(Math.round(v))}
          onChange={(v) => {
            const n = Math.round(v);
            setNup(Math.round((up / N) * n));
            setN(n);
          }}
        />
        <RangeControl
          label={
            <>
              Spins along the field <Tex tex="N_\uparrow" />
            </>
          }
          value={up}
          min={0}
          max={N}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(v) => setNup(Math.round(v))}
          testId="paramagnet-up"
        />
      </div>
      <div className="level-editor__plots">
        <Plot
          title={`Entropy of ${N} spins against energy per spin, with the tangent at N↑ = ${up}: its slope is 1/T.`}
          x={{ domain: [-1, 1], label: 'U/(NμB)' }}
          y={{ domain: [0, Smax * 1.1 + 0.1], label: 'S/k_B = ln Ω' }}
          width={320}
          height={240}
        >
          <Line xs={ks.map(u)} ys={S} className="theory" />
          <Line
            xs={[u0 - half, u0 + half]}
            ys={[S0 - slope * half, S0 + slope * half]}
            className="paramagnet-tangent"
          />
          <Points data={[{ x: u0, y: S0, label: `ln Ω = ${formatNumber(S0, 4)}` }]} />
        </Plot>
        <Plot
          title={`Temperature against energy per spin: positive below U = 0, negative above. Exact counting (points) and Stirling's 2/ln(N↑/N↓) (line).`}
          x={{ domain: [-1, 1], label: 'U/(NμB)' }}
          y={{ domain: [-T_CLIP, T_CLIP], label: 'k_BT/μB' }}
          width={320}
          height={240}
        >
          <Band
            xs={[0, 1]}
            lo={[-T_CLIP, -T_CLIP]}
            hi={[T_CLIP, T_CLIP]}
            className="paramagnet-negative"
          />
          <HLine y={0} className="cv-classical" />
          <Curve
            f={(x) => {
              const k = ((1 - x) * N) / 2;
              const t = 2 / Math.log(k / (N - k));
              return Math.abs(t) > T_CLIP ? Number.NaN : t;
            }}
            samples={400}
            className="theory"
          />
          <Points
            className="measured"
            data={ks
              .filter((k) => Number.isFinite(temps[k]!) && Math.abs(temps[k]!) <= T_CLIP)
              .filter((_, i, arr) => arr.length < 80 || i % Math.ceil(arr.length / 80) === 0)
              .map((k) => ({
                x: u(k),
                y: temps[k]!,
                label: `N↑ = ${k}: ${formatNumber(temps[k]!, 3)}`,
              }))}
            r={2.5}
          />
          {Number.isFinite(st.temperature) && Math.abs(st.temperature) <= T_CLIP && (
            <Points data={[{ x: u0, y: st.temperature, label: 'now' }]} />
          )}
        </Plot>
      </div>
      <p className="readout" data-testid="paramagnet-readout">
        {up} of {N} spins along the field, {N - up} against: <Tex tex="U" /> ={' '}
        {formatNumber(st.energy, 4)} μB, <Tex tex="\ln\Omega" /> = {formatNumber(st.lnOmega, 4)},
        and <Tex tex="k_BT" /> = <strong>{temperatureText(st.temperature)}</strong>.{' '}
        {negative
          ? 'Negative temperature: adding energy lowers the entropy. In contact with any system at positive temperature, this one gives energy away, so it is hotter than every positive temperature.'
          : Number.isFinite(st.temperature)
            ? 'Positive temperature: adding energy raises the entropy.'
            : ''}
      </p>
      <CurieLaw />
    </section>
  );
}

/** M/(Nμ) = tanh x against x = μB/k_BT, with Curie's law m = x. */
function CurieLaw() {
  const [x, setX] = useState(0.3);
  const m = Math.tanh(x);
  return (
    <div className="curie-law">
      <Plot
        title={`Magnetization per spin against μB/k_BT: tanh (solid) and Curie's law m = μB/k_BT (dashed). At μB/k_BT = ${formatNumber(x, 3)}, tanh gives ${formatNumber(m, 3)} and Curie ${formatNumber(x, 3)}.`}
        x={{ domain: [0, 3], label: 'μB/k_BT' }}
        y={{ domain: [0, 1.1], label: 'M/(Nμ)' }}
        height={220}
      >
        <HLine y={1} label="saturation" className="cv-classical" />
        <Curve f={(v) => statMech.paramagnet(v).magnetization} className="theory" />
        <Curve f={(v) => (v <= 1.1 ? v : Number.NaN)} className="theory-alt" />
        <Points data={[{ x, y: m, label: `M/Nμ = ${formatNumber(m, 3)}` }]} />
      </Plot>
      <div className="param-controls">
        <RangeControl
          label={
            <>
              Field over temperature <Tex tex="\mu B/k_BT" />
            </>
          }
          value={x}
          min={0.01}
          max={3}
          log
          onChange={setX}
          testId="curie-x"
        />
      </div>
      <p className="readout" data-testid="curie-readout">
        <Tex tex="M/N\mu = \tanh(\mu B/k_BT)" /> = <strong>{formatNumber(m, 3)}</strong>; Curie's
        law gives {formatNumber(x, 3)}, {formatNumber((100 * (x - m)) / m, 2)}% too high. Curie
        holds while each spin's magnetic energy is small next to <Tex tex="k_BT" />, and fails as
        the spins saturate.
      </p>
    </div>
  );
}
