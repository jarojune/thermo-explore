/**
 * Information and thermodynamics (curriculum 6.3).
 *
 * SzilardEngine: one molecule in a box at temperature T. A partition drops in at fraction f;
 * the demon looks which side the molecule is on and lets it push the partition, as a piston,
 * isothermally to the far wall: kT ln(1/f) or kT ln(1/(1 − f)) of work. The average over many
 * cycles is kT·H(f), the information gained, in nats; at most kT ln 2 per bit.
 *
 * ErasureLab: a bit stored as a particle in a double well (left = 0, right = 1) is reset to 1
 * by lowering the barrier, tilting, raising the barrier and untilting. Landauer: the mean work
 * cannot fall below kT ln 2. Slow protocols approach the bound; fast ones dissipate more.
 * Runs go in small chunks between frames so the page stays responsive.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng, information, type Rng } from '@thermo/core';
import { Curve, HLine, Line, Plot, Points, type Point } from '../plot/Plot';
import { formatNumber } from '../format';
import { Tex } from '../Tex';
import { RangeControl } from './RangeControl';

// --- Szilard -----------------------------------------------------------------------------------

export interface SzilardEngineProps {
  seed?: number;
  fraction?: number;
}

interface SzilardRecord {
  f: number;
  left: boolean;
  work: number;
}

export function SzilardEngine({ seed = 5, fraction = 0.5 }: SzilardEngineProps) {
  const rng = useRef<Rng>(createRng(seed));
  const [f, setF] = useState(fraction);
  const [log, setLog] = useState<SzilardRecord[]>([]);

  // Same draw as information.szilardCycles, keeping which side each molecule was on.
  const run = (n: number) => {
    const batch: SzilardRecord[] = [];
    for (let i = 0; i < n; i++) {
      const left = rng.current.next() < f;
      batch.push({ f, left, work: information.szilardWork(f, left ? 'left' : 'right') });
    }
    setLog((prev) => [...prev, ...batch]);
  };

  const n = log.length;
  const last = log[n - 1];
  const total = log.reduce((s, r) => s + r.work, 0);
  const mean = n ? total / n : NaN;
  const theory = information.szilardMeanWork(f);
  const sameF = log.every((r) => r.f === f);
  const running = useMemo(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    let sum = 0;
    log.forEach((r, i) => {
      sum += r.work;
      xs.push(i + 1);
      ys.push(sum / (i + 1));
    });
    return { xs, ys };
  }, [log]);

  // The box: partition at f, molecule on the side the demon saw, arrow for the expansion.
  const W = 240;
  const H = 120;
  const xP = 10 + f * (W - 20);
  const side = last?.left;
  const shown = last && last.f === f;

  return (
    <section className="szilard" aria-label="Szilard's one-molecule engine">
      <div className="szilard__top">
        <svg
          className="szilard__box"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={
            shown
              ? `Box with a partition at ${formatNumber(100 * f, 2)} % of its width; the molecule was found on the ${side ? 'left' : 'right'} and pushes the partition to the ${side ? 'right' : 'left'} wall.`
              : `Box with a partition at ${formatNumber(100 * f, 2)} % of its width.`
          }
        >
          <rect className="szilard__wall" x={10} y={10} width={W - 20} height={H - 20} />
          <line className="szilard__partition" x1={xP} x2={xP} y1={10} y2={H - 10} />
          {shown && (
            <>
              <circle
                className="szilard__molecule"
                cx={side ? 10 + (xP - 10) / 2 : xP + (W - 10 - xP) / 2}
                cy={H / 2 + 12}
                r={6}
              />
              <line
                className="szilard__arrow"
                x1={xP}
                x2={side ? W - 18 : 18}
                y1={H / 2 - 16}
                y2={H / 2 - 16}
                markerEnd="url(#szilard-head)"
              />
              <defs>
                <marker
                  id="szilard-head"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M0,0L10,5L0,10Z" className="szilard__arrowhead" />
                </marker>
              </defs>
            </>
          )}
        </svg>
        <div className="param-controls">
          <RangeControl
            label={
              <>
                Partition position <Tex tex="f" />
              </>
            }
            value={f}
            min={0.02}
            max={0.98}
            step={0.01}
            onChange={setF}
            testId="szilard-f"
          />
          <div className="choice-row">
            <button type="button" onClick={() => run(1)}>
              One cycle
            </button>
            <button type="button" onClick={() => run(100)}>
              100 cycles
            </button>
            <button type="button" onClick={() => setLog([])}>
              Start again
            </button>
          </div>
        </div>
      </div>
      <Plot
        title="Average work per cycle against the number of cycles (solid) and kT·H(f), the information gained per measurement (line)"
        x={{ domain: [0, Math.max(20, n)], label: 'cycles' }}
        y={{
          domain: [0, Math.max(1.2, 1.2 * Math.max(theory, ...running.ys.slice(-50)))],
          label: 'work per cycle (kT)',
        }}
        height={200}
      >
        {sameF && <HLine y={theory} label="kT·H(f)" className="theory" />}
        <HLine y={Math.LN2} label="kT ln 2" className="corrected" labelPosition="below-start" />
        {n > 0 && <Line xs={running.xs} ys={running.ys} />}
      </Plot>
      <p className="readout" data-testid="szilard-readout">
        {last
          ? `Last cycle: molecule on the ${last.left ? 'left' : 'right'}, work kT ln(1/${last.left ? 'f' : '(1 − f)'}) = ${formatNumber(last.work, 3)} kT. `
          : 'Run a cycle. '}
        {n > 0 && (
          <>
            Average over {n} cycles: <strong>{formatNumber(mean, 3)}</strong> kT.{' '}
          </>
        )}
        Each look gains <Tex tex="H(f) = -f\ln f - (1-f)\ln(1-f)" /> = {formatNumber(theory, 3)}{' '}
        nats = {formatNumber(information.binaryEntropyBits(f), 3)} bits, worth at most{' '}
        {formatNumber(theory, 3)} kT of work; f = ½ gives the most, ln 2 ={' '}
        {formatNumber(Math.LN2, 3)} kT. At 300 K one bit is worth{' '}
        {formatNumber(information.landauerBound(300) * 1e21, 3)} zJ — and erasing the record of it
        costs at least as much.
        {!sameF &&
          n > 0 &&
          ' (The average mixes cycles run at different f; start again to compare.)'}
      </p>
    </section>
  );
}

// --- Erasure -----------------------------------------------------------------------------------

export interface ErasureLabProps {
  seed?: number;
  /** Bits erased per click. */
  runs?: number;
  /** Runs simulated between animation frames. */
  chunk?: number;
  /** Starting protocol time. */
  duration?: number;
}

interface ErasureSummary {
  duration: number;
  works: number[];
  success: number;
}

/** Points along the potential, for a picture of the well at one moment. */
function wellCurve(s: number) {
  const { b, f } = information.erasureSchedule(s);
  return (x: number) => information.doubleWell(x, 12, b, f * 4);
}

export function ErasureLab({
  seed = 21,
  runs = 100,
  chunk = 5,
  duration: d0 = 4,
}: ErasureLabProps) {
  const rng = useRef<Rng>(createRng(seed));
  const [duration, setDuration] = useState(d0);
  const [results, setResults] = useState<ErasureSummary[]>([]);
  const [busy, setBusy] = useState<{ done: number; duration: number } | null>(null);
  const [path, setPath] = useState<{ t: number[]; x: number[] } | null>(null);
  const [stage, setStage] = useState(0);
  const cancel = useRef(false);

  useEffect(
    () => () => {
      cancel.current = true;
    },
    [],
  );

  const start = () => {
    if (busy) return;
    cancel.current = false;
    const d = duration;
    const works: number[] = [];
    let ok = 0;
    let done = 0;
    setBusy({ done: 0, duration: d });
    const step = () => {
      if (cancel.current) return;
      const n = Math.min(chunk, runs - done);
      const res = information.eraseBits(rng.current, {
        duration: d,
        runs: n,
        keep: done === 0 ? 1 : 0,
      });
      if (done === 0 && res.paths[0]) {
        setPath({ t: Array.from(res.schedule.t), x: Array.from(res.paths[0]) });
      }
      works.push(...res.works);
      ok += res.success * n;
      done += n;
      if (done < runs) {
        setBusy({ done, duration: d });
        setTimeout(step, 0);
      } else {
        setBusy(null);
        setResults((prev) => [
          ...prev.filter((r) => r.duration !== d),
          { duration: d, works, success: ok / runs },
        ]);
      }
    };
    setTimeout(step, 0);
  };

  const pts: Point[] = results
    .map((r) => {
      const m = r.works.reduce((a, b) => a + b, 0) / r.works.length;
      const v = r.works.reduce((a, b) => a + (b - m) ** 2, 0) / (r.works.length - 1);
      return {
        x: r.duration,
        y: m,
        yErr: Math.sqrt(v / r.works.length),
        label: `τ = ${formatNumber(r.duration, 3)}: ⟨W⟩ = ${formatNumber(m, 3)} kT`,
      };
    })
    .sort((a, b) => a.x - b.x);
  const latest = results.find((r) => r.duration === duration);
  const latestMean = latest ? latest.works.reduce((a, b) => a + b, 0) / latest.works.length : NaN;
  const yMax = Math.max(3, ...pts.map((p) => p.y + (p.yErr ?? 0))) * 1.1;
  const stageLabels = [
    'Barrier up',
    'Barrier lowered',
    'Tilted right',
    'Barrier raised',
    'Untilted',
  ];

  return (
    <section className="erasure-lab" aria-label="Erasing a bit stored in a double well">
      <div className="fluct-plots">
        <Plot
          title={`The double-well potential at the stage “${stageLabels[stage]}”`}
          x={{ domain: [-1.8, 1.8], label: 'position x (0 on the left, 1 on the right)' }}
          y={{ domain: [-20, 14], label: 'energy (kT)' }}
          height={200}
        >
          <Curve f={wellCurve(stage / 4)} className="theory" samples={120} />
        </Plot>
        <Plot
          title="One erasure: the particle's position against time through the protocol"
          x={{
            domain: [0, path ? path.t[path.t.length - 1]! : duration],
            label: 'time (γ/kT units)',
          }}
          y={{ domain: [-1.8, 1.8], label: 'x' }}
          height={200}
        >
          <HLine y={0} className="zero" />
          {path && <Line xs={path.t} ys={path.x} />}
        </Plot>
      </div>
      <div className="param-controls">
        <RangeControl
          label="Protocol stage (picture)"
          value={stage}
          min={0}
          max={4}
          step={1}
          format={(v) => stageLabels[Math.round(v)]!}
          onChange={(v) => setStage(Math.round(v))}
          testId="erasure-stage"
        />
        <RangeControl
          label={
            <>
              Protocol time <Tex tex="\tau" />
            </>
          }
          value={duration}
          min={1}
          max={64}
          log
          onChange={setDuration}
          testId="erasure-duration"
        />
        <div className="choice-row">
          <button type="button" onClick={start} disabled={busy !== null}>
            {busy ? `Erasing… ${busy.done}/${runs}` : `Erase ${runs} bits`}
          </button>
          <button
            type="button"
            onClick={() => {
              setResults([]);
              setPath(null);
            }}
            disabled={busy !== null}
          >
            Clear
          </button>
        </div>
      </div>
      <Plot
        title="Mean work to erase one bit against the protocol time (points with standard errors), and Landauer's bound kT ln 2 (line)"
        x={{ domain: [0.8, 80], label: 'protocol time τ', log: true }}
        y={{ domain: [0, yMax], label: '⟨W⟩ (kT)' }}
        height={220}
      >
        <HLine y={Math.LN2} label="kT ln 2" className="theory" />
        <Points data={pts} className="measured" />
      </Plot>
      <p className="readout" data-testid="erasure-readout" role="status">
        {latest ? (
          <>
            At τ = {formatNumber(duration, 3)}: ⟨W⟩ = <strong>{formatNumber(latestMean, 3)}</strong>{' '}
            kT over {latest.works.length} bits, {formatNumber(100 * latest.success, 3)} % reset
            correctly. Landauer&apos;s bound <Tex tex="k_BT\ln 2" /> = {formatNumber(Math.LN2, 3)}{' '}
            kT ({formatNumber(information.landauerBound(300) * 1e21, 3)} zJ at 300 K). Slower
            protocols come closer; none goes below.
          </>
        ) : busy ? (
          `Erasing bits with τ = ${formatNumber(busy.duration, 3)}…`
        ) : (
          'Choose a protocol time and erase a batch of bits. Try a fast and a slow one.'
        )}
      </p>
    </section>
  );
}
