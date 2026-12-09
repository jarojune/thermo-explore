import { describe, expect, it } from 'vitest';
import { BOUNDARY_EXAMPLES, canChange, classifySystem, exchanges } from './boundary';

describe('system boundaries @concept:systems-and-state', () => {
  const all = [false, true].flatMap((permeable) =>
    [false, true].flatMap((diathermal) =>
      [false, true].map((movable) => ({ permeable, diathermal, movable })),
    ),
  );

  it('only a boundary that blocks matter, heat and work makes an isolated system', () => {
    const isolated = all.filter((b) => classifySystem(b) === 'isolated');
    expect(isolated).toEqual([{ permeable: false, diathermal: false, movable: false }]);
    for (const b of isolated) expect(canChange(b).energy).toBe(false);
  });

  it('open systems exchange matter; closed ones exchange energy but never matter', () => {
    for (const b of all) {
      const kind = classifySystem(b);
      expect(kind === 'open').toBe(exchanges(b).includes('matter'));
      if (kind === 'closed') {
        expect(canChange(b).particles).toBe(false);
        expect(canChange(b).energy).toBe(true);
      }
    }
  });

  it('volume can change only if the boundary moves (work)', () => {
    for (const b of all) expect(canChange(b).volume).toBe(b.movable);
  });

  it('examples are classified as their names suggest', () => {
    const kind = (name: string) =>
      classifySystem(BOUNDARY_EXAMPLES.find((e) => e.name.startsWith(name))!.boundary);
    expect(kind('Sealed vacuum flask')).toBe('isolated');
    expect(kind('Sealed steel cylinder')).toBe('closed');
    expect(kind('Open cup')).toBe('open');
  });
});
