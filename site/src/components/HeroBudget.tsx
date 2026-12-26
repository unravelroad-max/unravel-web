'use client';

import type { CSSProperties } from 'react';
import { BUDGET_MAX, BUDGET_MIN, BUDGET_STEP } from '@/lib/prefs';
import { formatINR } from '@/lib/pricing';

type BudgetSliderProps = {
  /** Unique on the page: the hero and the onboarding pop-up each render one. */
  id: string;
  value: number;
  /** Called on every input event, so the value follows the thumb with no lag. */
  onChange: (budget: number) => void;
  per: 'per person' | 'per head';
};

/** The budget slider with its live rupee value. Shared by the hero and the onboarding pop-up. */
export function BudgetSlider({ id, value, onChange, per }: BudgetSliderProps) {
  const frac = (value - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN);
  return (
    <div>
      <label htmlFor={id} className="label block">
        Budget {per}, door to door
      </label>
      {/* tight: (a phone with its text enlarged) the figure follows the screen's width, so ₹1,00,000 stays on screen. */}
      <p className="price mt-0.5 text-figure tight:text-[clamp(1.75rem,14vw,2.875rem)]">{formatINR(value)}</p>
      <input
        id={id}
        type="range"
        min={BUDGET_MIN}
        max={BUDGET_MAX}
        step={BUDGET_STEP}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        // Screen readers say "₹25,000 per person" instead of "25000".
        aria-valuetext={`${formatINR(value)} ${per}`}
        className="budget-range"
        style={{ '--frac': frac } as CSSProperties}
      />
      <div
        aria-hidden="true"
        className="muted flex justify-between font-display text-[0.9375rem] font-semibold leading-tight tabular-nums"
      >
        <span>{formatINR(BUDGET_MIN)}</span>
        <span>{formatINR(BUDGET_MAX)}</span>
      </div>
    </div>
  );
}
