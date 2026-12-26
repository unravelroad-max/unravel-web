'use client';

import type { CSSProperties } from 'react';
import { Button } from '@/components/ui/Button';
import { usePrefs } from '@/lib/prefs';
import { SITE, TRAVELLER_LABEL } from '@/lib/site';
import type { TravellerFilter } from '@/lib/types';
import { useUI } from '@/lib/ui';

const TYPES: TravellerFilter[] = ['all', 'solo', 'couple', 'corporate'];

export function TopBar() {
  const { travellerType, setTravellerType } = usePrefs();
  const { openCallback, openOnboarding } = useUI();
  const index = TYPES.indexOf(travellerType);

  return (
    // Phone: the wordmark row (8 + 48 px) scrolls away and only the switch row stays stuck, 64 px (--bar-h).
    // A phone on its side (short:) has 390 px of height or less: the bar drops its padding and row gap, 96 px not 120.
    // tight: (a phone with its text enlarged) the bar is several rows tall, so it scrolls away with the page.
    <header className="on-deep sticky -top-14 z-30 bg-deep bar:top-0 short:-top-11 tight:static">
      {/* Phone: wordmark and actions on row one, the switch on its own row. When the two do not fit (wider
          letter-spacing, the fallback font before Barlow lands) the wordmark gives way first and takes two lines inside
          its 48px, so the bar keeps its height; only when even that does not fit does row one wrap.
          Desktop (bar:): one row, switch centred. */}
      <div className="container-road flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2 bar:grid bar:grid-cols-[1fr_26rem_1fr] bar:gap-x-6 short:gap-y-0 short:py-0">
        <span className="flex min-h-12 min-w-min flex-1 items-center font-display text-[1.375rem] font-bold leading-none bar:text-2xl short:min-h-11">
          {SITE.name}
        </span>

        {/* Before the actions in the source, so on desktop Tab follows the eye: switch, then the actions on its right.
            On a phone it is ordered last and takes a full row.
            tight: (a phone with its text enlarged) four labels no longer fit one row, so it is two rows of two. */}
        <div
          role="radiogroup"
          aria-label="Show trips for"
          className="relative order-last grid basis-full auto-rows-fr grid-cols-4 rounded-card bg-deep-alt p-1 bar:order-none tight:grid-cols-2"
        >
          {/* The sliding beige block: one option wide and tall, moved by whole options (--i along the row; --c and --r
              in the two-by-two). Beige, not orange: orange is for the action. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1 top-1 h-[calc(100%-0.5rem)] w-[calc((100%-0.5rem)/4)] translate-x-[calc(var(--i)*100%)] rounded-control bg-surface transition-transform duration-short ease-out motion-reduce:transition-none tight:h-[calc((100%-0.5rem)/2)] tight:w-[calc((100%-0.5rem)/2)] tight:translate-x-[calc(var(--c)*100%)] tight:translate-y-[calc(var(--r)*100%)]"
            style={{ '--i': index, '--c': index % 2, '--r': Math.floor(index / 2) } as CSSProperties}
          />
          {TYPES.map((type) => {
            const selected = travellerType === type;
            return (
              <label key={type} className="group relative flex min-h-11 cursor-pointer items-center justify-center">
                <input
                  type="radio"
                  name="traveller-type"
                  value={type}
                  checked={selected}
                  onChange={() => setTravellerType(type)}
                  className="peer sr-only"
                />
                {/* on-surface gives the selected option the beige block's own ink.
                    Under 360px an option is 70px wide: the label drops to 16px so "Corporate" keeps side padding. */}
                <span
                  className={`relative font-display text-[1.0625rem] leading-none transition-colors duration-micro ease-out max-[359px]:text-[1rem] ${
                    selected ? 'on-surface font-bold' : 'font-semibold text-ink-muted group-hover:text-ink'
                  }`}
                >
                  {TRAVELLER_LABEL[type]}
                </span>
                {/* The radio itself is visually hidden, so the ring is drawn here, clear of the block. */}
                <span className="pointer-events-none absolute inset-0 rounded-control outline-offset-[var(--ring-offset)] outline-ink peer-focus-visible:outline peer-focus-visible:outline-[length:var(--ring-width)]" />
              </label>
            );
          })}
        </div>

        <div className="flex items-center gap-1 bar:gap-2 bar:justify-self-end">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={openOnboarding}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control font-display text-[1.0625rem] font-bold text-ink-muted transition-colors duration-micro ease-out hover:bg-hover hover:text-ink active:bg-hover active:text-ink sm:px-3"
          >
            {/* Sliders icon: not in the shared set. */}
            <svg
              viewBox="0 0 24 24"
              width={20}
              height={20}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0"
            >
              <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="8" cy="12" r="2" />
              <circle cx="14" cy="18" r="2" />
            </svg>
            <span className="sr-only sm:not-sr-only">Personalise</span>
          </button>
          {/* Under 360px the button pads 8px, not 16: at 320 the wordmark and the two actions then share row one. */}
          <Button
            variant="secondary"
            size="sm"
            className="max-[359px]:!px-2"
            aria-haspopup="dialog"
            onClick={() => openCallback()}
          >
            Call me back
          </Button>
        </div>
      </div>
    </header>
  );
}
