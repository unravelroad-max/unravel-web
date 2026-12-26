'use client';

import { MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';
import { PrefsProvider } from '@/lib/prefs';
import { UIProvider } from '@/lib/ui';

export function Providers({ children }: { children: ReactNode }) {
  return (
    // Site-wide motion: fast by default, and off for people who ask for reduced motion.
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: 'easeOut' }}>
      <PrefsProvider>
        <UIProvider>{children}</UIProvider>
      </PrefsProvider>
    </MotionConfig>
  );
}
