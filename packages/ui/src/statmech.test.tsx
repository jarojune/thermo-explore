import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IsingScan } from './learn/IsingScan';

afterEach(cleanup);

describe('IsingScan @concept:ising-model', () => {
  it('heats a lattice through T_c, plotting points as they are measured', async () => {
    render(<IsingScan L={16} equilibrate={20} measure={40} />);
    const readout = screen.getByTestId('ising-scan-readout');
    expect(readout.textContent).toMatch(/Run the scan/);
    fireEvent.click(screen.getByRole('button', { name: 'Run the scan' }));
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    await waitFor(() => expect(readout.textContent).toMatch(/^31 of 31/), { timeout: 10_000 });
    expect(screen.getByRole('button', { name: 'Scan again' })).toBeTruthy();
    // Ordered at the start, disordered at the end.
    const pts = [...document.querySelectorAll('.plot-points.measured')][0]!;
    const labels = [...pts.querySelectorAll('title')].map((t) => t.textContent ?? '');
    expect(labels).toHaveLength(31);
    const absM = (s: string) => Number(/⟨\|m\|⟩ = ([\d.]+)/.exec(s)![1]);
    expect(absM(labels[0]!)).toBeGreaterThan(0.99);
    expect(absM(labels[30]!)).toBeLessThan(0.4);
  });

  it('can be stopped part-way', async () => {
    render(<IsingScan L={64} equilibrate={50} measure={50} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run the scan' }));
    await waitFor(() =>
      expect(screen.getByTestId('ising-scan-readout').textContent).toMatch(/^\d+ of 31/),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    const n = Number(/^(\d+)/.exec(screen.getByTestId('ising-scan-readout').textContent!)![1]);
    expect(n).toBeLessThan(31);
    expect(screen.getByRole('button', { name: 'Scan again' })).toBeTruthy();
  });
});
