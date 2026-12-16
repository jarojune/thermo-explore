import { afterEach, describe, expect, it } from 'vitest';
import { connectSim } from './connect';
import { resetChannels, sendCommand, setParams, simChannel } from './stores';
import { ManualScheduler } from './test-utils';

afterEach(() => resetChannels());

describe('connectSim', () => {
  function setup() {
    const scheduler = new ManualScheduler();
    const sim = connectSim({
      id: 'lab',
      engine: 'particle-lab',
      params: { N: 60, L: 0 },
      scheduler,
      stepsPerFrame: 100,
      budgetMs: 1e9,
      readoutMs: 0,
    });
    return { sim, scheduler };
  }

  it('publishes parameters, readouts and status on the channel', () => {
    const { sim, scheduler } = setup();
    const ch = simChannel('lab');
    expect(ch.params.get().N).toBe(60);
    sendCommand('lab', { type: 'play' });
    expect(ch.status.get().running).toBe(true);
    for (let i = 0; i < 30; i++) scheduler.frame();
    const r = ch.readout.get()!;
    expect(r.obs.T).toBeGreaterThan(0);
    expect(r.averages.T!.samples).toBeGreaterThan(5);
    expect(ch.recorder.get()).toBe(sim.recorder);
    sim.dispose();
    expect(ch.recorder.get()).toBeNull();
  });

  it('forwards parameter changes from any island and reflects clamping', () => {
    const { sim } = setup();
    setParams('lab', { T: 700 });
    expect(sim.host.params.T).toBe(700);
    expect(simChannel('lab').readout.get()!.obs.T).toBeCloseTo(700, 6);
    setParams('lab', { T: 99999 });
    expect(simChannel('lab').params.get().T).toBe(1200);
    sim.dispose();
  });

  it('reset clears the recorder and restarts from the seed', () => {
    const { sim } = setup();
    sendCommand('lab', { type: 'step', n: 50 });
    sendCommand('lab', { type: 'step', n: 50 });
    expect(sim.recorder.getSeries('T').t.length).toBe(2);
    sendCommand('lab', { type: 'reset', seed: 9 });
    expect(simChannel('lab').status.get().seed).toBe(9);
    expect(sim.recorder.getSeries('T').t.length).toBe(1);
    expect(sim.latest()!.obs.t).toBe(0);
    sim.dispose();
  });

  it('counts the steps since the state was initialised, and starts again on reset', () => {
    const { sim } = setup();
    sendCommand('lab', { type: 'step', n: 50 });
    sendCommand('lab', { type: 'step', n: 70 });
    expect(simChannel('lab').readout.get()!.steps).toBe(120);
    sendCommand('lab', { type: 'resetAverages' });
    expect(simChannel('lab').readout.get()!.steps).toBe(120);
    sendCommand('lab', { type: 'reset' });
    expect(simChannel('lab').readout.get()!.steps).toBe(0);
    sendCommand('lab', { type: 'step', n: 30 });
    expect(simChannel('lab').readout.get()!.steps).toBe(30);
    sim.dispose();
  });

  it('restart averages keeps the run and its series but starts the averages afresh', () => {
    const { sim } = setup();
    for (let i = 0; i < 5; i++) sendCommand('lab', { type: 'step', n: 50 });
    expect(simChannel('lab').readout.get()!.averages.T!.samples).toBeGreaterThan(3);
    const t = sim.latest()!.obs.t;
    const recorded = sim.recorder.getSeries('T').t.length;
    sendCommand('lab', { type: 'resetAverages' });
    expect(simChannel('lab').readout.get()!.averages.T).toBeUndefined();
    expect(sim.latest()!.obs.t).toBe(t);
    expect(sim.recorder.getSeries('T').t.length).toBe(recorded);
    sendCommand('lab', { type: 'step', n: 50 });
    expect(simChannel('lab').readout.get()!.averages.T!.samples).toBe(1);
    sim.dispose();
  });

  it('publishes snapshots for histograms', () => {
    const { sim } = setup();
    sendCommand('lab', { type: 'step', n: 10 });
    expect(simChannel('lab').snapshot.get()).toBeInstanceOf(Float32Array);
    sim.dispose();
  });
});
