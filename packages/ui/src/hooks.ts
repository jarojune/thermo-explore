/** Hooks shared by islands that bind to a sim channel. */

import { useStore } from '@nanostores/react';
import { type RefObject, useEffect, useState } from 'react';
import type { ReadableAtom } from 'nanostores';
import { simChannel } from '@thermo/runtime';

/** False during SSR and the hydration render, true afterwards. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

/**
 * A store's value, but `initial` until hydration has finished. Islands hydrate after the sim
 * has started, so reading the live value in the first render would not match the server HTML.
 */
export function useLive<T>(store: ReadableAtom<T>, initial: T): T {
  const value = useStore(store);
  return useHydrated() ? value : initial;
}

/** Count this element as a viewer of the sim while it is on screen (see SimChannel.viewers). */
export function useViewer(bind: string | undefined, ref: RefObject<Element | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!bind || !el || typeof IntersectionObserver === 'undefined') return;
    const viewers = simChannel(bind).viewers;
    let counted = false;
    const set = (on: boolean) => {
      if (on === counted) return;
      counted = on;
      viewers.set(viewers.get() + (on ? 1 : -1));
    };
    const io = new IntersectionObserver((entries) => set(entries.some((e) => e.isIntersecting)));
    io.observe(el);
    return () => {
      io.disconnect();
      set(false);
    };
  }, [bind, ref]);
}
