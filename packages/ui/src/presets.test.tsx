import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type Readout, resetChannels, simChannel } from '@thermo/runtime';
import { ParamControls, applyPreset, presetToSI } from './sim/ParamControls';

afterEach(() => {
  cleanup();
  resetChannels();
  vi.restoreAllMocks();
});

describe('presets', () => {
  it('converts display units to SI and reports values that would be clamped', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(presetToSI('piston-lab', { label: 'Push', values: { H: 17.025 } }).H).toBeCloseTo(
      1.7025e-8,
      20,
    );
    expect(error).not.toHaveBeenCalled();
    // Metres written where nanometres were meant: 1.7e-8 nm is far below the minimum.
    presetToSI('piston-lab', { label: 'Push', values: { H: 1.7025e-8 } });
    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(/preset "Push" set H = .* nm, outside/),
    );
  });

  it('checks every preset when the controls mount', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ParamControls
        bind="lab"
        engine="piston-lab"
        presets={[{ label: 'Bad', values: { Tw: 5000 } }]}
      />,
    );
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/preset "Bad" set Tw = 5000 K/));
  });

  it('holds a parameter at the latest measurement: the piston stops where it is', () => {
    const ch = simChannel('lab');
    ch.params.set({ H: 3.405e-8, walls: 0 });
    const readout: Readout = {
      t: 1e-11,
      obs: { Y: 2.5e-8 },
      measured: {},
      averages: {},
      epoch: 1,
      paramsVersion: 0,
      steps: 0,
    };
    act(() => ch.readout.set(readout));
    const still = { label: 'Still', values: { walls: 1 }, hold: { H: 'Y' } };
    expect(applyPreset('lab', 'piston-lab', still)).toEqual({ walls: 1, H: 2.5e-8 });
    render(<ParamControls bind="lab" engine="piston-lab" keys={['H']} presets={[still]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Still' }));
    expect(ch.params.get().H).toBe(2.5e-8);
    expect(ch.params.get().walls).toBe(1);
  });
});
