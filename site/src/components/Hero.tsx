'use client';

import { BudgetSlider } from '@/components/HeroBudget';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { cheapestTrip } from '@/components/trips/cheapest';
import { cities } from '@/data/cities';
import { trips } from '@/data/trips';
import { usePrefs } from '@/lib/prefs';
import { filterTrips, formatINR } from '@/lib/pricing';
import { perPerson } from '@/lib/site';
import { useUI } from '@/lib/ui';
import { WHATSAPP_IS_PLACEHOLDER, whatsappLink } from '@/lib/whatsapp';

const LINE =
  'Travel, stay, food and activities from your door and back, in one total per person. You pay the partners their normal price. They pay us.';
const LINE_CORPORATE =
  'Team offsites from the office door and back: travel, stay, food and activities in one total per head. Your company pays the partners their normal price. They pay us.';

export function Hero() {
  const { travellerType, cityId, budget, setCityId, setBudget } = usePrefs();
  const { openCallback } = useUI();
  // The same count as the Trips heading, shown where the thumb is.
  const count = filterTrips(trips, { type: travellerType, cityId, budget }).length;
  const cheapest = count === 0 ? cheapestTrip(trips, travellerType, cityId) : null;

  return (
    // No lane line above the hero. On desktop it fills one screen under the bar. Its top padding is a whole section
    // gap, the same as the space below it (its own half gap plus the next section's), so the content sits centred
    // between the bar and the next heading with no dead band under it (Hallmark 79).
    <section
      className="section lg:flex lg:min-h-[clamp(34rem,calc(100svh_-_11.5rem),44rem)] lg:items-center lg:pt-[var(--section-gap)]"
      aria-labelledby="hero-title"
    >
      <div className="container-road lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:content-center lg:gap-x-[var(--split-gap)] xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="lg:self-end">
          <h1 id="hero-title" className="h-display">
            <span className="mb-[0.1em] block text-[0.58em] leading-[1.15] tracking-normal lg:mb-[0.24em]">Door to door trips.</span>{' '}
            <span className="block">
              You pay us <span className="tag-zero tag-zero-sticker">{formatINR(0)}</span>.
            </span>
          </h1>
          <p className="mt-3 max-w-[36ch] text-pretty text-lead lg:mt-10 lg:max-w-[40ch]">
            {travellerType === 'corporate' ? LINE_CORPORATE : LINE}
          </p>
        </div>

        <div
          role="group"
          aria-label="Your city and budget"
          className="panel mt-6 p-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center lg:p-8"
        >
          <label htmlFor="hero-city" className="label block">
            Leaving from
          </label>
          <select id="hero-city" className="field mt-2" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}
              </option>
            ))}
          </select>
          {/* A lane line between the two controls. */}
          <div className="lane mb-4 mt-5" />
          <BudgetSlider id="hero-budget" value={budget} onChange={setBudget} per={perPerson(travellerType)} />
          {/* Live result of the two controls. Not a live region: the Trips count line already announces it. */}
          <a href="#trips" className="group -mb-2 mt-1 flex min-h-11 items-center justify-between gap-x-3 rounded-control tight:flex-wrap">
            {count > 0 ? (
              <span>
                {/* The space is inside the string: as a separate text node it drops out of the link's accessible name. */}
                <span className="price text-[1.625rem] leading-none">{count}</span>
                {count === 1 ? ' trip fits' : ' trips fit'}
              </span>
            ) : (
              <span>
                No trips fit.
                {cheapest && (
                  <>
                    {' '}
                    Cheapest is <span className="price text-amount">{formatINR(cheapest.total)}</span>
                  </>
                )}
              </span>
            )}
            <span className="font-semibold underline decoration-[1.5px] underline-offset-4 group-hover:decoration-2">
              See them
            </span>
          </a>
        </div>

        <div className="mt-6 lg:col-start-1 lg:row-start-2 lg:mt-16 lg:self-start">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" href={whatsappLink({ travellerType, cityId, budget })} target="_blank">
              <Icon name="whatsapp" /> Plan on WhatsApp
            </Button>
            <Button size="lg" variant="secondary" aria-haspopup="dialog" onClick={() => openCallback()}>
              <Icon name="phone" /> Call me back
            </Button>
          </div>
          {WHATSAPP_IS_PLACEHOLDER && (
            <p className="muted mt-3 text-sm lg:mt-4">WhatsApp number not set yet. The button opens WhatsApp and asks you to choose a contact.</p>
          )}
        </div>
      </div>
    </section>
  );
}
