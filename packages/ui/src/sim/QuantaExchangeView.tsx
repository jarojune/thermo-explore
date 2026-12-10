/**
 * Quanta Exchange view (curriculum 2.6, 2.8): every oscillator of two Einstein solids as a
 * cell shaded by how many quanta it holds (or the balls of an Ehrenfest urn), a histogram of
 * the macrostates visited so far against the exact counting prediction, and the entropy
 * bookkeeping S = k_B ln Ω.
 *
 * Reservoir use (curriculum 3.1): with a small solid A against a big solid B, the histogram of
 * q_A is the canonical distribution, and option `boltzmann` overlays the Boltzmann prediction
 * P(q_A) = g(q_A) e^{−q_A ε/k_BT} / Z at the reservoir's temperature; option `log` plots the
 * probabilities on a log scale, where the Boltzmann factor is a straight line.
 *
 * Options (from <Sim view={…}>): histogram (default true), entropy (default true),
 * boltzmann (default false), log (default false).
 */

import { useRef } from 'react';
import {
  QUANTA_MODES,
  decodeQuantaSnapshot,
  einsteinSolid,
  lnBinomial,
  statMech,
  type QuantaSnapshot,
} from '@thermo/core';
import { simChannel } from '@thermo/runtime';
import { Bars, Line, Plot } from '../plot/Plot';
import { formatNumber } from '../format';
import { useLive } from '../hooks';
import type { ViewProps } from './view-props';

const W = 560;
const H = 230;

/** Exact equilibrium probabilities of the macrostate, cached per system. */
function exactDistribution(s: QuantaSnapshot): number[] {
  if (s.mode === QUANTA_MODES.urn) {
    const N = s.NA;
    return Array.from({ length: N + 1 }, (_, k) => Math.exp(lnBinomial(N, k) - N * Math.LN2));
  }
  return einsteinSolid.sharedQuanta(s.NA, s.NB, s.q).probability;
}

interface Tally {
  key: string;
  last: Float32Array | null;
  counts: number[];
  total: number;
  exact: number[];
}

function Grid({
  x0,
  y0,
  w,
  h,
  n,
  from,
  count,
  name,
}: {
  x0: number;
  y0: number;
  w: number;
  h: number;
  n: Float32Array;
  from: number;
  count: number;
  name: string;
}) {
  const cols = Math.max(1, Math.ceil(Math.sqrt((count * w) / h)));
  const rows = Math.max(1, Math.ceil(count / cols));
  const cw = w / cols;
  const chh = h / rows;
  const sz = Math.min(cw, chh);
  const showNumbers = sz >= 18;
  const cells = [];
  for (let i = 0; i < count; i++) {
    const v = n[from + i]!;
    const cx = x0 + (i % cols) * cw;
    const cy = y0 + Math.floor(i / cols) * chh;
    cells.push(
      <g key={i}>
        <rect
          className="quanta-cell"
          x={cx + 1}
          y={cy + 1}
          width={Math.max(1, sz - 2)}
          height={Math.max(1, sz - 2)}
          rx={Math.min(3, sz / 5)}
          style={{ fillOpacity: v === 0 ? 0.06 : Math.min(1, 0.22 + 0.2 * v) }}
        />
        {showNumbers && v > 0 && (
          <text className="quanta-cell__n" x={cx + sz / 2} y={cy + sz / 2 + 4} textAnchor="middle">
            {v}
          </text>
        )}
      </g>,
    );
  }
  return (
    <g className="quanta-solid" data-solid={name}>
      {cells}
    </g>
  );
}

export function QuantaExchangeView({ id, options = {} }: ViewProps) {
  const ch = simChannel(id);
  const buf = useLive(ch.snapshot, null);
  const readout = useLive(ch.readout, null);
  const params = useLive(ch.params, {});
  const tally = useRef<Tally>({ key: '', last: null, counts: [], total: 0, exact: [] });
  if (!buf) {
    return (
      <div className="quanta">
        <div className="quanta__stage" aria-hidden="true" />
      </div>
    );
  }
  const s = decodeQuantaSnapshot(buf);
  const urn = s.mode === QUANTA_MODES.urn;
  const touching = (params as Record<string, number>).contact !== 0;
  const macro = urn ? s.NL : s.qA;
  const size = urn ? s.NA : s.q;

  // Histogram of the macrostates seen in this run (reset when the system changes).
  const key = `${readout?.epoch ?? 0}:${s.mode}:${s.NA}:${s.NB}:${s.q}:${touching}`;
  const t = tally.current;
  if (t.key !== key) {
    tally.current = {
      key,
      last: null,
      counts: new Array(size + 1).fill(0),
      total: 0,
      exact: exactDistribution(s),
    };
  }
  if (tally.current.last !== buf) {
    // Count each new snapshot once, however often the view re-renders.
    tally.current.last = buf;
    tally.current.counts[macro] = (tally.current.counts[macro] ?? 0) + 1;
    tally.current.total++;
  }
  const { counts, total, exact } = tally.current;
  // The Boltzmann factor x = e^{−ε/k_BT} at the temperature of the whole (A and B together).
  const x = statMech.reservoirBoltzmannFactor(s.NA + s.NB, s.q);
  const boltzmann =
    options.boltzmann === true && !urn ? statMech.boltzmannQuanta(s.NA, x, s.q) : undefined;

  const obs = readout?.obs ?? {};
  const lnOmega = obs.lnOmega ?? 0;
  const deficit = obs.lnOmegaDeficit ?? 0;
  const stageLabel = urn
    ? `Ehrenfest urn: ${s.NL} of ${s.NA} balls on the left, ${s.NA - s.NL} on the right.`
    : `Two Einstein solids ${touching ? 'touching' : 'separated'}: A has ${s.NA} oscillators holding ${s.qA} quanta, B has ${s.NB} holding ${s.q - s.qA}.`;

  const pad = 14;
  const half = (W - 3 * pad) / 2;
  const NA = s.NA,
    NB = s.NB;
  // In proportion to the number of oscillators, but never too thin to see (a lone oscillator
  // against a big reservoir).
  const wA = urn
    ? half
    : Math.max(70, Math.min(W - 3 * pad - 70, ((W - 3 * pad) * NA) / (NA + NB)));
  const wB = urn ? half : W - 3 * pad - wA;

  return (
    <div className="quanta">
      <svg
        className="quanta__stage"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={stageLabel}
        data-testid="quanta-stage"
      >
        {urn ? (
          <Urn s={s} x0={pad} w={half} />
        ) : (
          <>
            <text x={pad} y={16} className="quanta__label">
              A: {s.qA} quanta in {NA} oscillator{NA === 1 ? '' : 's'}
            </text>
            <text x={W - pad} y={16} className="quanta__label" textAnchor="end">
              B: {s.q - s.qA} quanta in {NB}
            </text>
            <Grid x0={pad} y0={26} w={wA} h={H - 34} n={s.n} from={0} count={NA} name="A" />
            <rect
              className={`quanta__contact ${touching ? 'is-touching' : ''}`}
              x={pad + wA + 2}
              y={26}
              width={pad - 4}
              height={H - 34}
            />
            <Grid
              x0={2 * pad + wA}
              y0={26}
              w={wB}
              h={H - 34}
              n={s.n}
              from={NA}
              count={NB}
              name="B"
            />
          </>
        )}
      </svg>
      <div className="instruments">
        {options.entropy !== false && readout && (
          <p className="instrument-note" data-testid="quanta-readout">
            {urn ? (
              <>
                Ω = C(N, N<sub>L</sub>) ways to choose which balls are on the left: ln Ω ={' '}
                {formatNumber(lnOmega, 4)}.
              </>
            ) : (
              <>
                ln Ω<sub>A</sub> = {formatNumber(obs.lnOmegaA ?? 0, 4)}, ln Ω<sub>B</sub> ={' '}
                {formatNumber(obs.lnOmegaB ?? 0, 4)}, so ln Ω = {formatNumber(lnOmega, 4)} and S ={' '}
                {formatNumber(lnOmega, 4)} k<sub>B</sub>.{' '}
                {touching
                  ? `Temperatures from each solid's energy: A ${formatNumber(obs.TA ?? 0, 3)} K, B ${formatNumber(obs.TB ?? 0, 3)} K.`
                  : 'The solids are separated: each keeps its own quanta.'}
              </>
            )}{' '}
            {(touching || urn) &&
              (deficit < 0.05
                ? 'This is the most probable macrostate.'
                : `The most probable macrostate (${s.mostProbable}) has e^${formatNumber(deficit, 3)} ≈ ${formatNumber(Math.exp(Math.min(deficit, 700)), 3)} times as many microstates as this one.`)}
          </p>
        )}
        {options.histogram !== false && (touching || urn) && (
          <MacroHistogram
            counts={counts}
            total={total}
            exact={exact}
            now={macro}
            label={urn ? 'balls on the left, N_L' : 'quanta in A, q_A'}
            boltzmann={boltzmann}
            log={options.log === true}
          />
        )}
        {boltzmann && (
          <p className="instrument-note" data-testid="quanta-boltzmann">
            Reservoir: {s.NA + s.NB} oscillators sharing {s.q} quanta, so each Boltzmann step down
            costs a factor e<sup>−ε/k_BT</sup> = {formatNumber(x, 3)} (k<sub>B</sub>T ={' '}
            {formatNumber(-1 / Math.log(x), 3)} ε). With{' '}
            {s.NA === 1 ? 'one oscillator' : `${s.NA} oscillators`} in A, q<sub>A</sub> quanta can
            be shared {s.NA === 1 ? 'in one way' : `in g(q_A) = C(q_A + ${s.NA - 1}, q_A) ways`}, so
            P(q
            <sub>A</sub>) ∝ {s.NA === 1 ? '' : 'g(q_A) × '}
            {formatNumber(x, 3)}
            <sup>
              q<sub>A</sub>
            </sup>
            .
          </p>
        )}
      </div>
    </div>
  );
}

function Urn({ s, x0, w }: { s: QuantaSnapshot; x0: number; w: number }) {
  const N = s.NA;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < N; i++) (s.n[i] === 0 ? left : right).push(i);
  const boxH = H - 34;
  const per = Math.max(1, Math.ceil(Math.sqrt((N * w) / boxH)));
  const cell = Math.min(w / per, boxH / Math.ceil(N / per));
  const r = Math.max(1.2, cell * 0.38);
  const draw = (balls: number[], bx: number) =>
    balls.map((b, k) => (
      <circle
        key={b}
        className="urn-ball"
        cx={bx + (k % per) * cell + cell / 2}
        cy={26 + boxH - (Math.floor(k / per) * cell + cell / 2)}
        r={r}
      />
    ));
  return (
    <g>
      <text x={x0} y={16} className="quanta__label">
        Left: {left.length}
      </text>
      <text x={W - x0} y={16} className="quanta__label" textAnchor="end">
        Right: {right.length}
      </text>
      <rect className="urn" x={x0} y={26} width={w} height={boxH} rx={6} />
      <rect className="urn" x={W - x0 - w} y={26} width={w} height={boxH} rx={6} />
      {draw(left, x0)}
      {draw(right, W - x0 - w)}
    </g>
  );
}

function MacroHistogram({
  counts,
  total,
  exact,
  now,
  label,
  boltzmann,
  log = false,
}: {
  counts: number[];
  total: number;
  exact: number[];
  now: number;
  label: string;
  /** Canonical (Boltzmann) prediction to overlay, index = macrostate. */
  boltzmann?: number[] | undefined;
  /** Probabilities on a log axis. */
  log?: boolean;
}) {
  // Show the range where anything happens: the exact distribution's bulk plus every visit.
  let lo = exact.length - 1,
    hi = 0;
  const peak = Math.max(...exact);
  exact.forEach((p, k) => {
    if (p > peak * 1e-4 || counts[k]! > 0) {
      lo = Math.min(lo, k);
      hi = Math.max(hi, k);
    }
  });
  lo = Math.max(0, lo - 1);
  hi = Math.min(exact.length - 1, hi + 1);
  const ks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const freq = ks.map((k) => (total > 0 ? counts[k]! / total : 0));
  const yMax = log ? 1 : Math.max(peak, ...freq) * 1.1 || 1;
  const yMin = log ? Math.max(1e-12, Math.min(peak * 1e-4, total > 0 ? 0.5 / total : 1)) : 0;
  return (
    <div data-testid="quanta-histogram">
      <Plot
        title={`How often each macrostate has been seen (bars, ${total} frames) against exact counting (line)${boltzmann ? ' and the Boltzmann distribution (dashed)' : ''}. Now at ${now}.`}
        x={{ domain: [lo - 0.5, hi + 0.5], label }}
        y={{ domain: [yMin, yMax], label: 'probability', log }}
        height={220}
      >
        <Bars
          edges={[...ks.map((k) => k - 0.5), hi + 0.5]}
          heights={freq}
          className="histogram-observed"
        />
        <Line xs={ks} ys={ks.map((k) => exact[k]!)} className="theory" />
        {boltzmann && <Line xs={ks} ys={ks.map((k) => boltzmann[k] ?? 0)} className="theory-alt" />}
        <Line xs={[now, now]} ys={[yMin || 0, yMax]} className="quanta-now" />
      </Plot>
      <p className="muted">
        Bars: the share of frames spent at each macrostate in this run. Line: Ω of that macrostate
        divided by the total number of microstates, from exact counting.
        {boltzmann &&
          ' Dashed: the Boltzmann distribution, which treats B as an infinite reservoir at the same temperature.'}
      </p>
    </div>
  );
}
