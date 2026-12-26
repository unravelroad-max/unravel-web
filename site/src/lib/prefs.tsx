'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clampBudget, DEFAULT_PREFS, readPrefs, writeQuery, type PrefsState } from './prefsState';
import type { TravellerFilter } from './types';

export { BUDGET_MAX, BUDGET_MIN, BUDGET_STEP } from './prefsState';

const STORAGE_KEY = 'ur:prefs';

export type Prefs = PrefsState & {
  setTravellerType: (type: TravellerFilter) => void;
  setCityId: (cityId: string) => void;
  setBudget: (budget: number) => void;
  setOnboarded: (value?: boolean) => void;
  /** False on the server and on the first client render, true once the URL and saved values are loaded. */
  ready: boolean;
};

const PrefsContext = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  // Server and first client render both use the defaults, so the HTML matches.
  const [state, setState] = useState<PrefsState>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // storage blocked (private mode): the URL and defaults still work
    }
    setState(readPrefs(window.location.search, stored));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    // Wait for the slider to settle: Safari throws after 100 replaceState calls in 30 seconds.
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // storage blocked or full: nothing to save to
      }
      const query = writeQuery(window.location.search, state);
      if (query !== window.location.search) {
        window.history.replaceState(null, '', window.location.pathname + query + window.location.hash);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [ready, state]);

  const setTravellerType = useCallback(
    (travellerType: TravellerFilter) => setState((s) => ({ ...s, travellerType })),
    [],
  );
  const setCityId = useCallback((cityId: string) => setState((s) => ({ ...s, cityId })), []);
  const setBudget = useCallback((budget: number) => setState((s) => ({ ...s, budget: clampBudget(budget) })), []);
  const setOnboarded = useCallback((value = true) => setState((s) => ({ ...s, hasOnboarded: value })), []);

  const value = useMemo(
    () => ({ ...state, ready, setTravellerType, setCityId, setBudget, setOnboarded }),
    [state, ready, setTravellerType, setCityId, setBudget, setOnboarded],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const prefs = useContext(PrefsContext);
  if (!prefs) throw new Error('usePrefs must be used inside <PrefsProvider>');
  return prefs;
}
