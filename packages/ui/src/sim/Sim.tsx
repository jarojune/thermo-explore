/**
 * <Sim>: one simulation island (architecture §6.3). It owns the SimHost for its id, draws the
 * engine's view and instruments, offers transport controls, generated parameter controls,
 * CSV export, and keeps the URL in sync so a link reproduces the run.
 *
 * Pauses itself when scrolled off-screen or when the tab is hidden; with
 * prefers-reduced-motion it waits for the play button.
 */

import { useEffect, useRef, useState } from 'react';
import { getQuantity } from '@thermo/core';
import {
  type ConnectedSim,
  connectSim,
  decodeSimState,
  encodeSimState,
  getEngine,
  replaceQuery,
  sendCommand,
  setParams,
  simChannel,
  timeScale,
} from '@thermo/runtime';
import { ParamControls, type Preset, presetToSI } from './ParamControls';
import { VIEWS } from './views';
import { useLive } from '../hooks';

export interface SimProps {
  id: string;
  engine: string;
  /** Initial parameters in display units (the URL overrides them). */
  params?: Record<string, number>;
  seed?: number;
  presets?: Preset[];
  /** Parameters to offer controls for (default: all). */
  controls?: string[] | false;
  autoplay?: boolean;
  /** Mirror parameters and seed in the URL. */
  url?: boolean;
  /**
   * Steps per 1/60 s at normal speed: steps per frame on a 60 Hz display. Faster or slower
   * displays get proportionally fewer or more steps per frame, so a sim runs at the same pace
   * everywhere.
   */
  stepsPerFrame?: number;
  /** Force where the engine runs (default: a worker when available). */
  mode?: 'worker' | 'main';
  caption?: string;
  /** Engine actions offered as buttons, e.g. [{ name: 'equalSpeeds', label: 'Equal speeds' }]. */
  actions?: { name: string; label: string }[];
  /** Options for the engine's view (Particle Lab: arrows, track, flashes, toggles). */
  view?: Record<string, unknown>;
}

const SPEEDS = [
  { label: 'Slow', factor: 0.25 },
  { label: 'Normal', factor: 1 },
  { label: 'Fast', factor: 4 },
];

/** The frame rate `stepsPerFrame` is written for. */
const REFERENCE_FPS = 60;

/**
 * Steps per frame are given for 60 frames a second, but the loop runs once per display refresh
 * (120 Hz, 165 Hz…), so it scales them by 60 / fps. The fps is rounded to 5 so that jitter
 * does not keep changing the speed. The factor stays within 0.25 to 2: a display above 240 Hz
 * is rare, and below 30 fps the device is struggling, so the time budget limits the steps
 * anyway and the slow-device notice should report it.
 */
export function frameRateFactor(fps: number | undefined): number {
  if (!fps || !Number.isFinite(fps) || fps <= 0) return 1;
  const rounded = Math.max(5, Math.round(fps / 5) * 5);
  return Math.min(2, Math.max(0.25, REFERENCE_FPS / rounded));
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Sim({
  id,
  engine,
  params = {},
  seed = 1,
  presets,
  controls,
  autoplay = true,
  url = true,
  stepsPerFrame = 120,
  mode,
  caption,
  actions,
  view,
}: SimProps) {
  const [sim, setSim] = useState<ConnectedSim | null>(null);
  const [speed, setSpeed] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const channel = simChannel(id);
  const status = useLive(channel.status, { running: false, stats: null, seed });
  const wantsPlay = useRef(autoplay);
  const def = getEngine(engine);

  // Create the host once per id/engine.
  useEffect(() => {
    const fromUrl = url ? decodeSimState(id, def.params, window.location.search) : { params: {} };
    const initial = { ...presetToSI(engine, { label: '', values: params }), ...fromUrl.params };
    const s = connectSim({
      id,
      engine,
      params: initial,
      seed: fromUrl.seed ?? seed,
      stepsPerFrame,
      ...(mode ? { mode } : {}),
    });
    s.host.step(0);
    setSim(s);
    wantsPlay.current = autoplay && !prefersReducedMotion();
    return () => s.dispose();
  }, [id, engine]);

  // Run only while the sim or something bound to it is on screen and the tab is visible;
  // resume if the user wanted play.
  useEffect(() => {
    if (!sim || !root.current) return;
    let visible = false;
    const update = () => {
      const seen = visible || channel.viewers.get() > 0;
      const run = wantsPlay.current && seen && !document.hidden;
      if (run && !sim.host.running) sendCommand(id, { type: 'play' });
      if (!run && sim.host.running) sendCommand(id, { type: 'pause' });
    };
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      update();
    });
    io.observe(root.current);
    const unsubViewers = channel.viewers.listen(update);
    document.addEventListener('visibilitychange', update);
    return () => {
      io.disconnect();
      unsubViewers();
      document.removeEventListener('visibilitychange', update);
    };
  }, [sim, id, channel]);

  // URL sync (debounced).
  useEffect(() => {
    if (!sim || !url) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const q = new URLSearchParams(window.location.search);
        encodeSimState(
          id,
          def.params,
          { params: channel.params.get(), seed: channel.status.get().seed, defaultSeed: seed },
          q,
        );
        replaceQuery(q);
      }, 300);
    };
    const a = channel.params.listen(write);
    // Status changes every readout; only a new seed matters for the URL.
    let lastSeed = channel.status.get().seed;
    const b = channel.status.listen((st) => {
      if (st.seed === lastSeed) return;
      lastSeed = st.seed;
      write();
    });
    return () => {
      a();
      b();
      clearTimeout(timer);
    };
  }, [sim, id, url, seed, channel, def]);

  // Keep simulated time per second of wall-clock time constant: engines take smaller steps for
  // hot, light or small particles, so more steps are needed for the picture to show them moving
  // faster, and a display that refreshes more often gets fewer steps per frame.
  const liveParams = useLive(channel.params, {});
  const scale = timeScale(def, liveParams);
  const fpsFactor = frameRateFactor(status.stats?.fps);
  const requested = stepsPerFrame * speed * scale * fpsFactor;
  useEffect(() => {
    sim?.host.setSpeed(requested);
  }, [sim, requested]);

  // Slow device: if the time budget keeps cutting the steps per frame well below what was
  // asked for, suggest fewer particles (cost is proportional to N).
  const [slow, setSlow] = useState<{ ratio: number } | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const slowFor = useRef(0);
  useEffect(() => {
    const st = status.stats;
    if (!status.running || !st || dismissed) {
      slowFor.current = 0;
      return;
    }
    const ratio = st.steps / Math.max(1, Math.round(requested));
    slowFor.current = ratio < 0.5 ? slowFor.current + 1 : 0;
    // readouts arrive about every 150 ms: 20 in a row is about 3 s
    if (slowFor.current >= 20 && !slow) setSlow({ ratio });
  }, [status, requested, dismissed, slow]);
  const nSpec = def.params.N;
  const suggestedN =
    slow && nSpec && liveParams.N
      ? Math.max(nSpec.min, Math.round((liveParams.N * slow.ratio) / 0.8 / 10) * 10)
      : null;

  const View = VIEWS[engine];
  const running = status.running;

  const togglePlay = () => {
    wantsPlay.current = !running;
    sendCommand(id, { type: running ? 'pause' : 'play' });
  };

  const downloadCsv = () => {
    if (!sim) return;
    const keys = sim.recorder.keys();
    const units: Record<string, string> = {};
    for (const k of keys) {
      const q = getQuantity(k);
      if (q) units[k] = q.siUnit;
    }
    const blob = new Blob([sim.recorder.toCSV(keys, units)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${id}-${engine}-seed${status.seed}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="sim" ref={root} data-sim={id} data-running={running ? 'true' : 'false'}>
      <div className="sim__stage">
        {View ? (
          <View sim={sim} id={id} {...(view ? { options: view } : {})} />
        ) : (
          <p>No view for {engine}.</p>
        )}
      </div>
      <div className="sim__transport" role="toolbar" aria-label={`${def.title} controls`}>
        <button type="button" className="primary" onClick={togglePlay} aria-pressed={running}>
          {running ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          onClick={() => sendCommand(id, { type: 'step', n: stepsPerFrame })}
          disabled={running}
        >
          Step
        </button>
        <button type="button" onClick={() => sendCommand(id, { type: 'reset' })}>
          Reset
        </button>
        <button
          type="button"
          onClick={() => sendCommand(id, { type: 'resetAverages' })}
          title="Keep the run going but start the averages and error bars afresh (e.g. after a warm-up)"
        >
          Restart averages
        </button>
        <button
          type="button"
          onClick={() => sendCommand(id, { type: 'reset', seed: (status.seed % 999_983) + 1 })}
          title="Restart with different random initial conditions"
        >
          New run
        </button>
        <label className="sim__speed">
          Speed{' '}
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => (
              <option key={s.label} value={s.factor}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={downloadCsv} disabled={!sim}>
          Download CSV
        </button>
        <span className="sim__stats muted" aria-live="off" data-testid="sim-stats">
          {status.stats
            ? `seed ${status.seed} · ${status.stats.mode === 'worker' ? 'worker' : 'main thread'} · ${Math.round(status.stats.fps)} fps · ${status.stats.steps} steps/frame · ${Number.isFinite(status.stats.msPerStep) ? `${Math.round(status.stats.msPerStep * 1000)} µs/step` : ''}`
            : 'starting…'}
        </span>
      </div>
      {slow && !dismissed && (
        <div className="sim__notice" role="status" data-testid="slow-notice">
          This device is running the simulation at about {Math.round(slow.ratio * 100)} % of the
          requested speed.{' '}
          {suggestedN !== null && suggestedN < (liveParams.N ?? 0) && (
            <button
              type="button"
              className="chip"
              onClick={() => {
                setParams(id, { N: suggestedN });
                setSlow(null);
                slowFor.current = 0;
              }}
            >
              Use {suggestedN} particles
            </button>
          )}
          <button type="button" className="chip" onClick={() => setDismissed(true)}>
            Keep as is
          </button>
        </div>
      )}
      {actions && actions.length > 0 && (
        <div className="sim__actions" role="group" aria-label="Disturb the system">
          <span className="muted">Disturb:</span>
          {actions.map((a) => (
            <button
              key={a.name}
              type="button"
              className="chip"
              onClick={() => sendCommand(id, { type: 'action', name: a.name })}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
      {controls !== false && (
        <ParamControls
          bind={id}
          engine={engine}
          {...(controls ? { keys: controls } : {})}
          {...(presets ? { presets } : {})}
        />
      )}
      {caption && <p className="sim__caption muted">{caption}</p>}
    </div>
  );
}
