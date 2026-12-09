/** "Mark as understood" for a concept page, and the hook the concept map uses. */

import { useEffect } from 'react';
import { useStore } from '@nanostores/react';
import { loadProgress, setUnderstood, understood } from './progress';
import { useHydrated } from '../hooks';

/** Understood concept ids (empty until hydrated, so server HTML matches). */
export function useUnderstood(): string[] {
  useEffect(loadProgress, []);
  const ids = useStore(understood);
  return useHydrated() ? ids : [];
}

export function MarkUnderstood({ concept }: { concept: string }) {
  const ids = useUnderstood();
  const on = ids.includes(concept);
  return (
    <div className="mark-understood">
      <button
        type="button"
        aria-pressed={on}
        className={on ? 'chip is-on' : 'chip'}
        onClick={() => setUnderstood(concept, !on)}
        data-testid="mark-understood"
      >
        {on ? '✓ Marked as understood' : 'Mark as understood'}
      </button>
      <span className="muted small"> Saved in this browser only.</span>
    </div>
  );
}
