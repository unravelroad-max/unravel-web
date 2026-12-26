'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePrefs } from './prefs';
import type { Trip } from './types';

export type UI = {
  callbackOpen: boolean;
  /** The trip the visitor asked a call-back about, or null for a general call-back. */
  callbackTrip: Trip | null;
  openCallback: (trip?: Trip) => void;
  closeCallback: () => void;

  onboardingOpen: boolean;
  openOnboarding: () => void;
  /** Closes the pop-up and remembers that this visitor has seen it. */
  closeOnboarding: () => void;

  /** True once the intro loader has finished, been skipped, or decided not to play. */
  introDone: boolean;
  finishIntro: () => void;
};

const UIContext = createContext<UI | null>(null);

/** Must sit inside <PrefsProvider>. */
export function UIProvider({ children }: { children: ReactNode }) {
  const { ready, hasOnboarded, setOnboarded } = usePrefs();
  const [callback, setCallback] = useState<{ open: boolean; trip: Trip | null }>({ open: false, trip: null });
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [introDone, setIntroDone] = useState(false);

  // First visit: once the loader is out of the way, ask who is travelling.
  useEffect(() => {
    if (introDone && ready && !hasOnboarded) setOnboardingOpen(true);
  }, [introDone, ready, hasOnboarded]);

  const openCallback = useCallback((trip?: Trip) => setCallback({ open: true, trip: trip ?? null }), []);
  const closeCallback = useCallback(() => setCallback((c) => ({ ...c, open: false })), []);
  const openOnboarding = useCallback(() => setOnboardingOpen(true), []);
  const closeOnboarding = useCallback(() => {
    setOnboardingOpen(false);
    setOnboarded(true);
  }, [setOnboarded]);
  const finishIntro = useCallback(() => setIntroDone(true), []);

  const value = useMemo(
    () => ({
      callbackOpen: callback.open,
      callbackTrip: callback.trip,
      openCallback,
      closeCallback,
      onboardingOpen,
      openOnboarding,
      closeOnboarding,
      introDone,
      finishIntro,
    }),
    [callback, onboardingOpen, introDone, openCallback, closeCallback, openOnboarding, closeOnboarding, finishIntro],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI(): UI {
  const ui = useContext(UIContext);
  if (!ui) throw new Error('useUI must be used inside <UIProvider>');
  return ui;
}
