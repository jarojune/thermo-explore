/**
 * Reading progress, kept in this browser only (localStorage): which concepts the reader has
 * marked as understood. No account, nothing sent anywhere.
 */

import { atom } from 'nanostores';

const KEY = 'thermo-explore:understood';

function load(): string[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Concept ids marked as understood. Loaded lazily on first use in the browser. */
export const understood = atom<string[]>([]);
let loaded = false;

export function loadProgress(): void {
  if (loaded) return;
  loaded = true;
  understood.set(load());
  if (typeof window !== 'undefined') {
    // Keep tabs in sync.
    window.addEventListener('storage', (e) => {
      if (e.key === KEY) understood.set(load());
    });
  }
}

export function setUnderstood(id: string, on: boolean): void {
  loadProgress();
  const cur = new Set(understood.get());
  if (on) cur.add(id);
  else cur.delete(id);
  const next = [...cur].sort();
  understood.set(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or disabled: progress lasts for this page view only
  }
}
