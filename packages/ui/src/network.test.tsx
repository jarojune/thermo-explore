import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { LAYOUTS, createRng, defaultParams, thermalNetwork } from '@thermo/core';
import { resetChannels, simChannel } from '@thermo/runtime';
import { ThermalNetworkView, linkAnchor } from './sim/ThermalNetworkView';

afterEach(() => {
  cleanup();
  resetChannels();
});

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  what: string;
}

/** Approximate box of an SVG text at 13 px: about 7.5 px per character, 10 px tall. */
function textBox(t: SVGTextElement): Box {
  const x = Number(t.getAttribute('x'));
  const y = Number(t.getAttribute('y'));
  const w = 7.5 * (t.textContent ?? '').length;
  const anchor = t.getAttribute('text-anchor') ?? 'start';
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return { x0, x1: x0 + w, y0: y - 10, y1: y + 2, what: `“${t.textContent}”` };
}

const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

describe('ThermalNetworkView layout', () => {
  it('puts a contact’s arrow in the middle of the gap between two squares', () => {
    const at = linkAnchor([0, 0], [200, 0], 20, 60);
    // Free stretch from x = 20 to x = 140.
    expect(at.x).toBeCloseTo(80, 9);
    expect(at.y).toBe(0);
  });

  const sizes = [
    [10, 10, 10],
    [10, 10, 1e6],
    [1e6, 10, 10],
    [1e6, 1e6, 1e6],
  ];
  const layouts = Object.entries(LAYOUTS);
  for (const [name, layout] of layouts)
    for (const [CA, CB, CC] of sizes)
      it(`${name}, C = ${CA}/${CB}/${CC} J/K: no label overlaps a body, another label or the edge`, () => {
        const params = {
          ...defaultParams(thermalNetwork.params),
          layout,
          CA: CA!,
          CB: CB!,
          CC: layout === LAYOUTS.thermometer ? 20 : CC!,
          TA: 1000,
          TB: 100,
          TC: 550,
        };
        const rng = createRng(1);
        const state = thermalNetwork.init(params, rng);
        thermalNetwork.step(state, params, thermalNetwork.timestep(params), rng);
        const ch = simChannel('net');
        act(() => ch.snapshot.set(thermalNetwork.snapshot!(state)));
        const { container } = render(<ThermalNetworkView sim={null} id="net" />);
        const svg = container.querySelector('svg')!;
        const [, , W, H] = svg.getAttribute('viewBox')!.split(' ').map(Number);
        const bodies: Box[] = [...svg.querySelectorAll('.network-body rect')].map((r) => {
          const x = Number(r.getAttribute('x'));
          const y = Number(r.getAttribute('y'));
          const w = Number(r.getAttribute('width'));
          return { x0: x, x1: x + w, y0: y, y1: y + w, what: 'a body' };
        });
        const labels = [
          ...svg.querySelectorAll<SVGTextElement>('.network-body__temp, .network-link__label'),
        ].map(textBox);
        expect(labels.length).toBeGreaterThan(1);
        for (const [i, l] of labels.entries()) {
          expect(l.x0 >= 0 && l.x1 <= W! && l.y0 >= 0 && l.y1 <= H!, `${l.what} inside`).toBe(true);
          for (const b of bodies) expect(overlap(l, b), `${l.what} on ${b.what}`).toBe(false);
          for (const m of labels.slice(i + 1))
            expect(overlap(l, m), `${l.what} on ${m.what}`).toBe(false);
        }
      });
});
