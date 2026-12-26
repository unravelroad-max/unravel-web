'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { cityName } from '@/data/cities';
import { trips } from '@/data/trips';
import { usePrefs } from '@/lib/prefs';
import { filterTrips, formatINR } from '@/lib/pricing';
import { perPerson, TRAVELLER_LABEL } from '@/lib/site';
import { whatsappLink } from '@/lib/whatsapp';
import { budgetToFit, cheapestTrip } from './cheapest';
import { TripCard } from './TripCard';

const fade = { opacity: 0, scale: 0.97 };
/** How many cards a phone shows before "Show all": 12 in one column is too long to scroll past. */
const PHONE_FIRST = 6;
/** How long the status line waits after the last slider movement, so one drag is one announcement. */
const STATUS_HOLD_MS = 400;

export function TripsSection() {
  const { travellerType, cityId, budget, setBudget } = usePrefs();
  const countRef = useRef<HTMLParagraphElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [showAll, setShowAll] = useState(false);

  const shown = filterTrips(trips, { type: travellerType, cityId, budget });
  const count = shown.length;
  const cheapest = count === 0 ? cheapestTrip(trips, travellerType, cityId) : null;
  const raiseTo = cheapest && budgetToFit(cheapest.total);

  // What the status line says. It follows a tap on the switch or a new city at once, but while a slider
  // moves it waits for the slider to rest: a screen reader then hears one count, not every step of the drag.
  const [said, setSaid] = useState({ count, travellerType, cityId });
  const slidAt = useRef(-Infinity);
  useEffect(() => {
    const onInput = (event: Event) => {
      if ((event.target as HTMLInputElement).type === 'range') slidAt.current = performance.now();
    };
    document.addEventListener('input', onInput, true);
    return () => document.removeEventListener('input', onInput, true);
  }, []);
  useEffect(() => {
    const say = () =>
      setSaid((was) =>
        was.count === count && was.travellerType === travellerType && was.cityId === cityId
          ? was
          : { count, travellerType, cityId },
      );
    if (performance.now() - slidAt.current > STATUS_HOLD_MS) return say();
    const timer = window.setTimeout(say, STATUS_HOLD_MS);
    return () => window.clearTimeout(timer);
    // budget: each step of the slider restarts the wait, even when the count did not change.
  }, [count, travellerType, cityId, budget]);

  const city = cityName(cityId);
  const typeWord = travellerType === 'all' ? '' : `${TRAVELLER_LABEL[travellerType].toLowerCase()} `;

  return (
    <section id="trips" aria-labelledby="trips-heading" className="section">
      <div className="container-road">
        <div className="lg:grid lg:grid-cols-[auto_1fr] lg:items-end lg:gap-x-6">
          <h2 id="trips-heading" className="h-section">
            Trips
          </h2>
          <div>
            {/* Focusable only from code: the raise-budget button and the pop-up both send focus here.
                w-fit and the wider offset: the ring wraps the sentence, clear of the digits, not the whole row. */}
            <p
              ref={countRef}
              id="trips-count"
              tabIndex={-1}
              role="status"
              className="mt-1 w-fit rounded-control text-lg font-semibold focus-visible:outline-offset-4 lg:mt-0 lg:text-xl"
            >
              <span className="price text-[1.625rem] leading-none">{said.count || 'No'}</span>
              {said.count === 1 ? ' trip fits' : ' trips fit'} your budget
              {/* Heard, not seen: without it a new type or city with the same count would announce nothing. */}
              <span className="sr-only">
                . {said.travellerType === 'all' ? 'All travellers' : TRAVELLER_LABEL[said.travellerType]}, from{' '}
                {cityName(said.cityId)}.
              </span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {travellerType === 'all' ? 'All travellers' : TRAVELLER_LABEL[travellerType]}, from {city}, up to{' '}
              {formatINR(budget)} {perPerson(travellerType)}
            </p>
            {/* PLACEHOLDER: remove this line when src/data/trips.ts holds real trips and partner prices. */}
            <p className="text-sm text-ink-muted">Sample trips and prices. Not real offers yet.</p>
          </div>
        </div>

        <div className="mt-4 lg:mt-6">
          {/* relative: a card that is leaving is lifted out of the grid so the rest can close up at once. */}
          <ul ref={listRef} className="relative grid gap-4 sm:grid-cols-2 sm:gap-[var(--grid-gap)] lg:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((trip, i) => (
                <motion.li
                  key={trip.id}
                  layout="position"
                  initial={fade}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={fade}
                  // Hidden with CSS, below sm only, so wider screens never depend on this state.
                  // rounded-card: when a card takes focus from code, its ring follows the ticket's corners.
                  className={`rounded-card ${!showAll && i >= PHONE_FIRST ? 'max-sm:hidden' : ''}`}
                  // The first card "Show all" reveals takes focus, because the button removes itself.
                  tabIndex={i === PHONE_FIRST ? -1 : undefined}
                >
                  <TripCard trip={trip} cityId={cityId} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>

          {!showAll && count > PHONE_FIRST && (
            <Button
              variant="secondary"
              className="mt-4 w-full sm:hidden"
              onClick={() => {
                setShowAll(true);
                // The new cards open below the button's place, so the page does not move.
                requestAnimationFrame(() =>
                  (listRef.current?.children[PHONE_FIRST] as HTMLElement | undefined)?.focus({ preventScroll: true }),
                );
              }}
            >
              Show all {count} trips
            </Button>
          )}

          {count === 0 && !cheapest && (
            <p>
              We have no {typeWord}trips from {city} yet.
            </p>
          )}

          {cheapest && (
            <div className="panel max-w-xl p-5 sm:p-6">
              <p>
                Nothing from {city} fits {formatINR(budget)} {perPerson(travellerType)}. The cheapest {typeWord}trip is:
              </p>
              <p className="h-title mt-3">{cheapest.trip.title}</p>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                <span className="price text-price">{formatINR(cheapest.total)}</span>
                <span className="text-sm text-ink-muted">{perPerson(cheapest.trip.type)}, door to door</span>
              </p>
              {raiseTo ? (
                <Button
                  size="lg"
                  className="mt-5 w-full sm:w-auto"
                  onClick={() => {
                    setBudget(raiseTo);
                    countRef.current?.focus();
                  }}
                >
                  Raise budget to {formatINR(raiseTo)}
                </Button>
              ) : (
                // The slider cannot reach this price, so offer a chat instead of a button that does nothing.
                <Button
                  size="lg"
                  className="mt-5 w-full sm:w-auto"
                  href={whatsappLink({ travellerType, cityId, budget, trip: cheapest.trip })}
                  target="_blank"
                >
                  <Icon name="whatsapp" /> Plan on WhatsApp
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
