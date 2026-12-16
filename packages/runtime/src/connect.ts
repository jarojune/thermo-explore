/**
 * Wires a SimHost, a Recorder and a SimChannel together: the glue every `<Sim>` uses.
 * Kept out of React so it can be tested in Node.
 */

import { type Readout, type SimChannel, simChannel } from './stores';
import { Recorder, type RecorderOptions } from './recorder';
import { SimHost, type SimHostOptions } from './sim-host';
import { type Frame, getEngine } from './driver';

export interface ConnectedSim {
  host: SimHost;
  recorder: Recorder;
  channel: SimChannel;
  /** Latest frame (for canvases that draw every animation frame). */
  latest(): Frame | null;
  /** Subscribe to every frame (renderers). */
  onFrame(cb: (frame: Frame) => void): () => void;
  dispose(): void;
}

export interface ConnectOptions extends SimHostOptions {
  id: string;
  recorder?: RecorderOptions;
  /** Readout publishing interval, ms. */
  readoutMs?: number;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function connectSim(opts: ConnectOptions): ConnectedSim {
  const channel = simChannel(opts.id);
  const host = new SimHost(opts);
  const recorder = new Recorder({
    cumulative: getEngine(opts.engine).cumulative ?? [],
    ...opts.recorder,
  });
  const readoutMs = opts.readoutMs ?? 150;
  let lastReadout = -Infinity;
  let latest: Frame | null = null;
  // Steps since the state was initialised: a new epoch (reset, or a param change the engine
  // cannot apply in place) starts the count again.
  let epoch = -1;
  let steps = 0;
  const frameListeners = new Set<(f: Frame) => void>();

  channel.params.set(host.params);
  channel.recorder.set(recorder);
  channel.status.set({ running: false, stats: host.stats, seed: host.seed });

  const publish = (frame: Frame) => {
    const averages: Readout['averages'] = {};
    for (const k of recorder.keys()) {
      const a = recorder.average(k);
      if (a) averages[k] = a;
    }
    channel.readout.set({
      t: frame.obs.t ?? 0,
      obs: frame.obs,
      measured: frame.measured,
      averages,
      epoch: frame.epoch,
      paramsVersion: frame.paramsVersion,
      steps,
    });
    channel.status.set({ running: host.running, stats: { ...host.stats }, seed: host.seed });
  };

  const unsubFrame = host.subscribe((frame) => {
    latest = frame;
    if (frame.epoch !== epoch) {
      epoch = frame.epoch;
      steps = 0;
    }
    steps += frame.steps;
    recorder.push(frame);
    for (const l of frameListeners) l(frame);
    if (frame.snapshot) channel.snapshot.set(frame.snapshot);
    const t = now();
    if (t - lastReadout >= readoutMs || !host.running) {
      lastReadout = t;
      publish(frame);
    }
  });

  const unsubParams = channel.params.listen((params) => {
    host.setParams(params);
    // Clamping may have adjusted values; reflect the host's view back.
    const hp = host.params;
    if (Object.keys(hp).some((k) => hp[k] !== params[k])) channel.params.set(hp);
  });

  const unsubCommands = channel.commands.listen((cmd) => {
    if (!cmd) return;
    switch (cmd.type) {
      case 'play':
        host.play();
        break;
      case 'pause':
        host.pause();
        break;
      case 'reset':
        recorder.clear();
        host.reset(cmd.seed);
        break;
      case 'action':
        host.dispatch(cmd.name, cmd.args);
        break;
      case 'step':
        host.step(cmd.n);
        break;
      case 'resetAverages': {
        recorder.resetAverages();
        const f = latest;
        if (f) publish(f);
        break;
      }
    }
    channel.status.set({ running: host.running, stats: { ...host.stats }, seed: host.seed });
  });

  return {
    host,
    recorder,
    channel,
    latest: () => latest,
    onFrame(cb) {
      frameListeners.add(cb);
      return () => frameListeners.delete(cb);
    },
    dispose() {
      unsubFrame();
      unsubParams();
      unsubCommands();
      host.destroy();
      channel.recorder.set(null);
      channel.status.set({ running: false, stats: null, seed: host.seed });
    },
  };
}
