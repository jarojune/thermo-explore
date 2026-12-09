import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { resetChannels, simChannel } from '@thermo/runtime';
import {
  DIMENSION_PUZZLES,
  WALLS,
  createRng,
  decodeParticleSnapshot,
  defaultParams,
  particleLab,
} from '@thermo/core';
import { UnitConverter, convertText } from './learn/UnitConverter';
import { DimensionGame } from './learn/DimensionGame';
import { DiceSampler } from './learn/DiceSampler';
import { BoundaryExplorer } from './learn/BoundaryExplorer';
import { CollisionSandbox } from './learn/CollisionSandbox';
import { MarkUnderstood } from './learn/Progress';
import { ConceptMap } from './learn/ConceptMap';
import { ParamControls } from './sim/ParamControls';
import { createCanvasMemory, absorbSnapshot } from './viz/ParticleCanvas';

afterEach(() => {
  cleanup();
  resetChannels();
  localStorage.clear();
});

describe('UnitConverter @concept:quantities-and-units', () => {
  it('converts between units of the same dimension and explains mismatches', () => {
    expect(convertText('65 mph', 'm/s')).toMatchObject({ ok: true });
    expect(convertText('65 mph', 'm/s').text).toMatch(/= 29\.0576 m\/s/);
    expect(convertText('20 °C', 'K').text).toMatch(/293\.15 K/);
    expect(convertText('3 kg', 'm').ok).toBe(false);
    expect(convertText('3 kg', 'm').text).toMatch(/Cannot convert/);
    expect(convertText('three', 'm').ok).toBe(false);
  });

  it('updates as the reader types and from example chips', () => {
    render(<UnitConverter />);
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '1 atm' } });
    fireEvent.change(screen.getByLabelText('Convert to'), { target: { value: 'kPa' } });
    expect(screen.getByTestId('converter-result').textContent).toMatch(/101\.325 kPa/);
    fireEvent.click(screen.getByRole('button', { name: '6 ft → m' }));
    expect(screen.getByTestId('converter-result').textContent).toMatch(/1\.8288 m/);
  });
});

describe('DimensionGame @concept:quantities-and-units', () => {
  it('scores a verdict and explains it', () => {
    render(<DimensionGame />);
    const first = DIMENSION_PUZZLES[0]!;
    expect(screen.getByTestId('puzzle-formula').textContent).toBe(first.formula);
    fireEvent.click(
      screen.getByRole('button', { name: first.valid ? 'Dimensionally valid' : 'Not valid' }),
    );
    expect(screen.getByTestId('puzzle-feedback').textContent).toMatch(/^Right\./);
    fireEvent.click(screen.getByRole('button', { name: 'Next formula' }));
    expect(screen.getByTestId('puzzle-formula').textContent).toBe(DIMENSION_PUZZLES[1]!.formula);
  });

  it('checks a typed formula', () => {
    render(<DimensionGame />);
    const box = screen.getByLabelText(/Formula, using/);
    fireEvent.change(box, { target: { value: 'E = m * v^2' } });
    expect(screen.getByTestId('own-formula-check').textContent).toMatch(/^Consistent/);
    fireEvent.change(box, { target: { value: 'E = m * v' } });
    expect(screen.getByTestId('own-formula-check').textContent).toMatch(/^Inconsistent/);
  });
});

describe('DiceSampler @concept:probability-and-distributions', () => {
  it('rolls, summarises and clears', () => {
    render(<DiceSampler dice={2} seed={5} />);
    expect(screen.getByTestId('dice-summary').textContent).toBe('No rolls yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Roll 10 000 times' }));
    const text = screen.getByTestId('dice-summary').textContent!;
    expect(text).toMatch(/^10,000 rolls/);
    const mean = Number(/Mean ([\d.]+)/.exec(text)![1]);
    expect(Math.abs(mean - 7)).toBeLessThan(0.1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('dice-summary').textContent).toBe('No rolls yet.');
  });
});

describe('BoundaryExplorer @concept:systems-and-state', () => {
  it('classifies the system as the wall properties change', () => {
    render(<BoundaryExplorer />);
    const kind = () => screen.getByTestId('boundary-kind').textContent;
    expect(kind()).toMatch(/^Closed/);
    fireEvent.click(screen.getByLabelText(/heat through/));
    expect(kind()).toMatch(/^Isolated/);
    fireEvent.click(screen.getByLabelText(/matter through/));
    expect(kind()).toMatch(/^Open/);
    fireEvent.click(screen.getByRole('button', { name: 'Gas under a piston' }));
    expect(kind()).toMatch(/^Closed/);
  });
});

describe('CollisionSandbox @concept:mechanics-refresher', () => {
  it('shows equal momentum before and after, and an energy loss only when inelastic', () => {
    render(<CollisionSandbox />);
    const rows = () =>
      [...screen.getByTestId('collision-totals').querySelectorAll('tbody tr')].map((r) =>
        [...r.querySelectorAll('td')].map((c) => c.textContent),
      );
    let [before, after] = rows();
    expect(after).toEqual(before);
    fireEvent.change(screen.getByLabelText('Bounciness (restitution)'), {
      target: { value: '0.5' },
    });
    [before, after] = rows();
    expect(after![0]).toBe(before![0]);
    expect(Number(after![2])).toBeLessThan(Number(before![2]));
  });
});

describe('Progress and concept map', () => {
  const nodes = [
    {
      id: 'a',
      number: '1.1',
      title: 'First',
      unit: 1,
      href: '/a',
      status: 'published' as const,
      prerequisites: [],
    },
    {
      id: 'b',
      number: '1.2',
      title: 'Second',
      unit: 1,
      href: '/b',
      status: 'draft' as const,
      prerequisites: ['a'],
    },
  ];

  it('marks a concept understood, persists it, and the map shows it', () => {
    render(
      <>
        <MarkUnderstood concept="a" />
        <ConceptMap nodes={nodes} unitTitles={{ 1: 'Matter in motion' }} />
      </>,
    );
    fireEvent.click(screen.getByTestId('mark-understood'));
    expect(screen.getByTestId('mark-understood').getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('thermo-explore:understood')!)).toEqual(['a']);
    expect(screen.getByTestId('progress-count').textContent).toMatch(/1 of 2/);
    expect(screen.getByRole('link', { name: /1\.1 ✓ understood\s*First/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /1\.2 · draft\s*Second/ })).toBeTruthy();
  });
});

describe('ParamControls: discrete and conditional parameters', () => {
  it('offers wall modes as a select and shows the wall temperature only for thermal walls', () => {
    simChannel('lab').params.set({ walls: WALLS.reflecting, Tw: 300 });
    render(<ParamControls bind="lab" engine="particle-lab" keys={['walls', 'Tw']} />);
    expect(screen.queryByLabelText(/Wall temperature/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Walls'), { target: { value: String(WALLS.thermal) } });
    expect(simChannel('lab').params.get().walls).toBe(WALLS.thermal);
    expect(screen.getAllByLabelText(/Wall temperature/).length).toBeGreaterThan(0);
  });
});

describe('ParticleCanvas memory', () => {
  it('turns wall hits into flashes that fade, and tracks particle 0', () => {
    const p = defaultParams(particleLab.params);
    const rng = createRng(1);
    const s = particleLab.init(p, rng);
    const dt = particleLab.timestep(p);
    for (let i = 0; i < 400; i++) particleLab.step(s, p, dt, rng);
    const mem = createCanvasMemory();
    absorbSnapshot(mem, decodeParticleSnapshot(particleLab.snapshot!(s)));
    expect(mem.flashes.length).toBeGreaterThan(0);
    expect(mem.trail.length).toBe(1);
    for (let k = 0; k < 20; k++)
      absorbSnapshot(mem, decodeParticleSnapshot(particleLab.snapshot!(s)));
    expect(mem.flashes.length).toBe(0); // no new hits without stepping: old ones faded
  });
});
