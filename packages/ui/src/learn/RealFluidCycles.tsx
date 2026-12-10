/**
 * Engineering cycles with real fluids (curriculum 6.4).
 *
 * RankineCycle: water in a steam power plant, drawn on a temperature–entropy diagram under the
 * saturation dome. Boiler and condenser pressures, turbine inlet temperature and the isentropic
 * efficiencies of turbine and pump set the cycle; the state table, the efficiency against
 * Carnot's between the same extreme temperatures, and the turbine-exit quality follow.
 *
 * RefrigerationCycle: R-134a in a vapour-compression refrigerator, drawn on the pressure–
 * enthalpy chart engineers use (log P). Evaporator and condenser temperatures, compressor
 * efficiency, superheat and subcooling set the cycle; COP against Carnot's follows.
 *
 * Properties come from tables generated with CoolProp (architecture §4.7), interpolated in
 * @thermo/core's realFluids model.
 */

import { useMemo, useState } from 'react';
import * as realFluids from '@thermo/core/real-fluids';
import { Area, Line, Plot, Points, usePlot, px } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

type FluidState = realFluids.FluidState;

const C0 = 273.15;
const kJ = (v: number) => v / 1000;

/** Text labels at data points (state numbers on a cycle diagram). */
function PointLabels({
  points,
  dx = 6,
  dy = -6,
}: {
  points: readonly { x: number; y: number; label: string; dx?: number; dy?: number }[];
  dx?: number;
  dy?: number;
}) {
  const { x, y } = usePlot();
  return (
    <g className="plot-labels" aria-hidden="true">
      {points.map((p) => (
        <text key={p.label} x={px(x(p.x) + (p.dx ?? dx))} y={px(y(p.y) + (p.dy ?? dy))}>
          {p.label}
        </text>
      ))}
    </g>
  );
}

function StateTable({
  rows,
  testId,
}: {
  rows: readonly { name: string; note: string; s: FluidState }[];
  testId: string;
}) {
  return (
    <table className="data-table cycle-states" data-testid={testId}>
      <thead>
        <tr>
          <th scope="col">State</th>
          <th scope="col">P (kPa)</th>
          <th scope="col">T (°C)</th>
          <th scope="col">h (kJ/kg)</th>
          <th scope="col">s (kJ/(kg·K))</th>
          <th scope="col">Quality x</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, note, s }) => (
          <tr key={name}>
            <th scope="row">
              {name} <span className="muted">{note}</span>
            </th>
            <td>{formatNumber(s.P / 1000, 4)}</td>
            <td>{formatNumber(s.T - C0, 4)}</td>
            <td>{formatNumber(kJ(s.h), 4)}</td>
            <td>{formatNumber(kJ(s.s), 4)}</td>
            <td>
              {s.phase === 'mixture'
                ? formatNumber(s.x, 3)
                : s.phase === 'liquid'
                  ? 'liquid'
                  : 'vapour'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The dome as one closed outline: saturated liquid up, saturated vapour down. */
function domeOutline<T>(
  dome: readonly realFluids.SaturationState[],
  liquid: (s: realFluids.SaturationState) => T,
  vapour: (s: realFluids.SaturationState) => T,
): T[] {
  return [...dome.map(liquid), ...[...dome].reverse().map(vapour)];
}

// --- Rankine -----------------------------------------------------------------------------------

export interface RankineCycleProps {
  /** Starting values: pressures in Pa, turbine inlet temperature in °C. */
  Pboiler?: number;
  Pcondenser?: number;
  turbineC?: number;
  etaTurbine?: number;
  etaPump?: number;
}

export function RankineCycle({
  Pboiler: Pb0 = 8e6,
  Pcondenser: Pc0 = 10e3,
  turbineC: T0 = 480,
  etaTurbine: et0 = 1,
  etaPump: ep0 = 1,
}: RankineCycleProps) {
  const f = realFluids.WATER;
  const [Pb, setPb] = useState(Pb0);
  const [Pc, setPc] = useState(Pc0);
  const [Tt, setTt] = useState(T0);
  const [etaT, setEtaT] = useState(et0);
  const [etaP, setEtaP] = useState(ep0);
  const dome = useMemo(() => realFluids.dome(f, 90), [f]);

  const cyc = useMemo(
    () =>
      realFluids.rankineCycle({
        Pboiler: Pb,
        Pcondenser: Pc,
        Tturbine: Tt + C0,
        etaTurbine: etaT,
        etaPump: etaP,
        fluid: f,
      }),
    [Pb, Pc, Tt, etaT, etaP, f],
  );
  const st = cyc.states;
  const Tsat = realFluids.saturationTemperature(f, Pb);
  const saturated = Tt + C0 <= Tsat;

  // The cycle's outline on T–s: pump, boiler isobar, turbine, condenser isobar.
  const path = useMemo(() => {
    const boiler = realFluids
      .isobar(f, Pb, st[2].T, st[3].T, 30)
      .filter((q) => q.h > st[2].h && q.h < st[3].h);
    const condenser = realFluids
      .isobar(f, Pc, st[1].T, Math.max(st[4].T, st[1].T), 20)
      .filter((q) => q.h > st[1].h && q.h < st[4].h)
      .reverse();
    return [st[1], st[2], ...boiler, st[3], st[4], ...condenser, st[1]];
  }, [st, Pb, Pc, f]);
  const sMax = Math.max(9.5, kJ(st[4].s) + 0.3, kJ(st[3].s) + 0.3);

  const lowQuality = st[4].phase === 'mixture' && st[4].x < 0.88;

  return (
    <section className="cycle-explorer" aria-label="Rankine steam cycle on a T–s diagram">
      <Plot
        title={`Rankine cycle on a temperature–entropy diagram for water: saturation dome (shaded), cycle 1-2-3-4 (solid)${etaT < 1 ? ', ideal turbine exit 4s (dashed)' : ''}`}
        x={{ domain: [0, sMax], label: 's (kJ/(kg·K))' }}
        y={{ domain: [0, Math.max(400, Tt + 40)], label: 'T (°C)' }}
        height={320}
      >
        <Area
          xs={domeOutline(
            dome,
            (d) => kJ(d.sf),
            (d) => kJ(d.sg),
          )}
          ys={domeOutline(
            dome,
            (d) => d.T - C0,
            (d) => d.T - C0,
          )}
          className="dome-fill"
        />
        {etaT < 1 && (
          <Line
            xs={[kJ(st[3].s), kJ(st['4s'].s)]}
            ys={[st[3].T - C0, st['4s'].T - C0]}
            className="theory-alt"
          />
        )}
        <Line xs={path.map((q) => kJ(q.s))} ys={path.map((q) => q.T - C0)} className="cycle" />
        <Points
          className="state"
          data={([1, 2, 3, 4] as const).map((k) => ({
            x: kJ(st[k].s),
            y: st[k].T - C0,
            label: `State ${k}`,
          }))}
        />
        <PointLabels
          points={([1, 2, 3, 4] as const).map((k) => ({
            x: kJ(st[k].s),
            y: st[k].T - C0,
            label: String(k),
            // 1 and 2 nearly coincide: put 1 below the point.
            ...(k === 1 ? { dy: 16 } : {}),
          }))}
        />
      </Plot>
      <div className="param-controls">
        <RangeControl
          label="Boiler pressure"
          value={Pb / 1e6}
          min={0.5}
          max={16}
          log
          unit="MPa"
          onChange={(v) => setPb(v * 1e6)}
          testId="rankine-boiler"
        />
        <RangeControl
          label="Condenser pressure"
          value={Pc / 1e3}
          min={5}
          max={100}
          log
          unit="kPa"
          onChange={(v) => setPc(v * 1e3)}
          testId="rankine-condenser"
        />
        <RangeControl
          label="Turbine inlet temperature"
          value={Tt}
          min={150}
          max={600}
          step={5}
          unit="°C"
          onChange={setTt}
          testId="rankine-turbine-T"
        />
        <RangeControl
          label={
            <>
              Turbine efficiency <Tex tex="\eta_t" />
            </>
          }
          value={etaT}
          min={0.5}
          max={1}
          step={0.01}
          onChange={setEtaT}
          testId="rankine-eta-t"
        />
        <RangeControl
          label={
            <>
              Pump efficiency <Tex tex="\eta_p" />
            </>
          }
          value={etaP}
          min={0.5}
          max={1}
          step={0.01}
          onChange={setEtaP}
          testId="rankine-eta-p"
        />
      </div>
      <p className="readout" data-testid="rankine-readout">
        Per kilogram of steam: the turbine gives {formatNumber(kJ(cyc.wTurbine), 4)} kJ, the pump
        takes {formatNumber(kJ(cyc.wPump), 3)} kJ (back-work ratio{' '}
        {formatNumber(100 * cyc.backWorkRatio, 2)} %), the boiler supplies{' '}
        {formatNumber(kJ(cyc.qIn), 4)} kJ. Thermal efficiency <Tex tex="\eta = w_{net}/q_{in}" /> ={' '}
        <strong>{formatNumber(100 * cyc.efficiency, 3)} %</strong>; Carnot between{' '}
        {formatNumber(st[1].T - C0, 3)} °C and {formatNumber(st[3].T - C0, 3)} °C allows{' '}
        {formatNumber(100 * cyc.carnot, 3)} %.{' '}
        {st[4].phase === 'mixture'
          ? `Steam leaves the turbine ${formatNumber(100 * st[4].x, 3)} % dry.`
          : 'Steam leaves the turbine still superheated.'}
        {lowQuality && ' Below about 88 % the droplets erode the last turbine blades.'}
        {saturated &&
          ` The turbine inlet is at or below boiling (${formatNumber(Tsat - C0, 4)} °C at this pressure), so the turbine takes saturated vapour.`}
      </p>
      <StateTable
        testId="rankine-states"
        rows={[
          { name: '1', note: 'condenser exit', s: st[1] },
          { name: '2', note: 'pump exit', s: st[2] },
          { name: '3', note: 'turbine inlet', s: st[3] },
          { name: '4', note: 'turbine exit', s: st[4] },
        ]}
      />
    </section>
  );
}

// --- Vapour compression ------------------------------------------------------------------------

export interface RefrigerationCycleProps {
  /** Starting values, °C and K. */
  evaporatorC?: number;
  condenserC?: number;
  etaCompressor?: number;
  superheat?: number;
  subcool?: number;
}

export function RefrigerationCycle({
  evaporatorC: Te0 = -10,
  condenserC: Tc0 = 40,
  etaCompressor: ec0 = 1,
  superheat: sh0 = 0,
  subcool: sc0 = 0,
}: RefrigerationCycleProps) {
  const f = realFluids.R134A;
  const [Te, setTe] = useState(Te0);
  const [Tc, setTc] = useState(Tc0);
  const [etaC, setEtaC] = useState(ec0);
  const [sh, setSh] = useState(sh0);
  const [sc, setSc] = useState(sc0);
  const dome = useMemo(() => realFluids.dome(f, 90), [f]);
  const cyc = useMemo(
    () =>
      realFluids.vaporCompressionCycle({
        Tevaporator: Te + C0,
        Tcondenser: Tc + C0,
        etaCompressor: etaC,
        superheat: sh,
        subcool: sc,
        fluid: f,
      }),
    [Te, Tc, etaC, sh, sc, f],
  );
  const st = cyc.states;
  const kPa = (P: number) => P / 1000;
  const order = [1, 2, 3, 4, 1] as const;

  return (
    <section
      className="cycle-explorer"
      aria-label="Vapour-compression refrigeration cycle on a P–h chart"
    >
      <Plot
        title={`Vapour-compression cycle for R-134a on a pressure–enthalpy chart (log pressure): saturation dome (shaded), cycle 1-2-3-4 (solid)${etaC < 1 ? ', ideal compressor exit 2s (dashed)' : ''}`}
        x={{ domain: [150, 470], label: 'h (kJ/kg)' }}
        y={{
          domain: [50, 4000],
          label: 'P (kPa)',
          log: true,
          format: (v) => formatNumber(v, 2),
        }}
        height={320}
      >
        <Area
          xs={domeOutline(
            dome,
            (d) => kJ(d.hf),
            (d) => kJ(d.hg),
          )}
          ys={domeOutline(
            dome,
            (d) => kPa(d.P),
            (d) => kPa(d.P),
          )}
          className="dome-fill"
        />
        {etaC < 1 && (
          <Line
            xs={[kJ(st[1].h), kJ(st['2s'].h)]}
            ys={[kPa(st[1].P), kPa(st['2s'].P)]}
            className="theory-alt"
          />
        )}
        <Line
          xs={order.map((k) => kJ(st[k].h))}
          ys={order.map((k) => kPa(st[k].P))}
          className="cycle"
        />
        <Points
          className="state"
          data={([1, 2, 3, 4] as const).map((k) => ({
            x: kJ(st[k].h),
            y: kPa(st[k].P),
            label: `State ${k}`,
          }))}
        />
        <PointLabels
          points={([1, 2, 3, 4] as const).map((k) => ({
            x: kJ(st[k].h),
            y: kPa(st[k].P),
            label: String(k),
          }))}
        />
      </Plot>
      <div className="param-controls">
        <RangeControl
          label="Evaporator temperature"
          value={Te}
          min={-30}
          max={10}
          step={1}
          unit="°C"
          onChange={(v) => setTe(Math.min(v, Tc - 5))}
          testId="fridge-evaporator"
        />
        <RangeControl
          label="Condenser temperature"
          value={Tc}
          min={20}
          max={60}
          step={1}
          unit="°C"
          onChange={(v) => setTc(Math.max(v, Te + 5))}
          testId="fridge-condenser"
        />
        <RangeControl
          label={
            <>
              Compressor efficiency <Tex tex="\eta_c" />
            </>
          }
          value={etaC}
          min={0.5}
          max={1}
          step={0.01}
          onChange={setEtaC}
          testId="fridge-eta"
        />
        <RangeControl
          label="Superheat at the compressor inlet"
          value={sh}
          min={0}
          max={15}
          step={1}
          unit="K"
          onChange={setSh}
          testId="fridge-superheat"
        />
        <RangeControl
          label="Subcooling at the valve inlet"
          value={sc}
          min={0}
          max={10}
          step={1}
          unit="K"
          onChange={setSc}
          testId="fridge-subcool"
        />
      </div>
      <p className="readout" data-testid="fridge-readout">
        Per kilogram of refrigerant: the evaporator takes {formatNumber(kJ(cyc.qL), 4)} kJ from the
        cold space, the compressor needs {formatNumber(kJ(cyc.w), 3)} kJ, the condenser rejects{' '}
        {formatNumber(kJ(cyc.qH), 4)} kJ. <Tex tex="\mathrm{COP} = q_L/w" /> ={' '}
        <strong>{formatNumber(cyc.cop, 3)}</strong>; Carnot between the evaporator and condenser
        allows {formatNumber(cyc.copCarnot, 3)}. As a heat pump the same machine gives{' '}
        {formatNumber(cyc.copHeatPump, 3)} (Carnot {formatNumber(cyc.copCarnotHeatPump, 3)}). The
        compressor raises the pressure {formatNumber(cyc.pressureRatio, 3)}-fold, from{' '}
        {formatNumber(kPa(cyc.Pevaporator), 3)} to {formatNumber(kPa(cyc.Pcondenser), 3)} kPa. The
        valve flashes {formatNumber(100 * Math.max(0, st[4].x), 3)} % of the liquid to vapour before
        it reaches the evaporator.
      </p>
      <StateTable
        testId="fridge-states"
        rows={[
          { name: '1', note: 'compressor inlet', s: st[1] },
          { name: '2', note: 'compressor exit', s: st[2] },
          { name: '3', note: 'valve inlet', s: st[3] },
          { name: '4', note: 'evaporator inlet', s: st[4] },
        ]}
      />
    </section>
  );
}
