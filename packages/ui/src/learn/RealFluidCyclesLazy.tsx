/**
 * Lazy entry points for the real-fluid cycle widgets (curriculum 6.4). The widgets need the
 * fluid property tables (about 36 KB gzipped); importing them through this wrapper keeps the
 * tables in their own chunk, fetched only by pages that draw a cycle.
 */

import { Suspense, lazy } from 'react';
import type { RankineCycleProps, RefrigerationCycleProps } from './RealFluidCycles';

export type { RankineCycleProps, RefrigerationCycleProps } from './RealFluidCycles';

const RankineImpl = lazy(() =>
  import('./RealFluidCycles').then((m) => ({ default: m.RankineCycle })),
);
const RefrigerationImpl = lazy(() =>
  import('./RealFluidCycles').then((m) => ({ default: m.RefrigerationCycle })),
);

const loading = <p className="muted">Loading the property tables…</p>;

export function RankineCycle(props: RankineCycleProps) {
  return (
    <Suspense fallback={loading}>
      <RankineImpl {...props} />
    </Suspense>
  );
}

export function RefrigerationCycle(props: RefrigerationCycleProps) {
  return (
    <Suspense fallback={loading}>
      <RefrigerationImpl {...props} />
    </Suspense>
  );
}
