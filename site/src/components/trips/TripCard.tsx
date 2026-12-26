'use client';

import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cityName } from '@/data/cities';
import { usePrefs } from '@/lib/prefs';
import { formatINR, tripEarning, tripTotal } from '@/lib/pricing';
import { perPerson, TRAVELLER_LABEL } from '@/lib/site';
import type { TravellerType, Trip } from '@/lib/types';
import { useUI } from '@/lib/ui';
import { whatsappLink } from '@/lib/whatsapp';

const TYPE_ICON: Record<TravellerType, IconName> = { solo: 'user', couple: 'users', corporate: 'briefcase' };

type TripCardProps = {
  trip: Trip;
  /**
   * A prop, not read from prefs: a card that is fading out keeps the city it was priced for,
   * so it never asks for a fare the trip does not have.
   */
  cityId: string;
};

// The ticket: the trip and its one total, a perforation, the beige bill that ends in ₹0, then the two actions.
// Three zones edge to edge in one card. There is no box inside it.
export function TripCard({ trip, cityId }: TripCardProps) {
  const { travellerType, budget } = usePrefs();
  const { openCallback } = useUI();
  const leg = trip.travel[cityId];
  const titleId = `trip-${trip.id}`;

  const rows = [
    { label: 'Travel', mode: leg.mode, amount: leg.amount },
    ...trip.lines.map((line) => ({ label: line.label, mode: undefined, amount: line.amount })),
  ];

  return (
    <article
      aria-labelledby={titleId}
      className="on-ground-alt flex h-full flex-col rounded-card border-control border-ink bg-ground-alt shadow-card"
    >
      {/* The head takes the spare height and the total sits at its foot: in a row of cards the
          perforation, the bill and the buttons line up even when one title runs to two lines. */}
      <div className="flex flex-1 flex-col px-4 pb-5 pt-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
          <Icon name={TYPE_ICON[trip.type]} size={16} />
          {TRAVELLER_LABEL[trip.type]}, {trip.days} days, from {cityName(cityId)}
        </p>
        <h3 id={titleId} className="h-title mt-2">
          {trip.title}
        </h3>
        {/* In the phone's single column no row evens the cards out, so a one-line blurb keeps room for two. */}
        <p className="mb-3 mt-1 text-pretty text-sm text-ink-muted max-sm:min-h-10">{trip.blurb}</p>
        {/* The caption sits beside the price only where every card is wide enough for a five-digit price with it
            (two columns from md, three from xl). Narrower, it is always on its own line, so cards in one list
            have one height. */}
        <p className="mt-auto flex flex-col flex-wrap items-baseline gap-x-2 md:flex-row lg:flex-col xl:flex-row">
          <span className="price text-price">{formatINR(tripTotal(trip, cityId))}</span>
          <span className="text-sm text-ink-muted">{perPerson(trip.type)}, door to door</span>
        </p>
      </div>

      {/* The perforation: a lane with a notch at each end. Each notch is a page-coloured circle centred on the card's
          outer edge, with the same outline, showing only its inner half: the card's outline reads as punched. */}
      <div
        aria-hidden="true"
        className="lane relative z-[1] before:absolute before:-left-[11px] before:-top-2 before:h-[18px] before:w-[18px] before:rounded-full before:border-control before:border-ink before:bg-ground before:[clip-path:inset(0_0_0_50%)] after:absolute after:-right-[11px] after:-top-2 after:h-[18px] after:w-[18px] after:rounded-full after:border-control after:border-ink after:bg-ground after:[clip-path:inset(0_50%_0_0)]"
      />

      {/* The bill: one column of amounts with one right edge, ending in ₹0. */}
      <div className="on-surface bg-surface px-4 pb-4 pt-3 lg:pt-4">
        <dl>
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-3 py-1">
              <dt>
                {row.label}
                {row.mode && <span className="text-sm text-ink-muted"> {row.mode}</span>}
              </dt>
              <dd className="price text-amount font-semibold">{formatINR(row.amount)}</dd>
            </div>
          ))}
        </dl>

        <div aria-hidden="true" className="my-2 h-px bg-edge opacity-45" />

        <p className="flex items-center justify-between gap-3 py-1 font-semibold">
          <span>You pay us</span> <span className="tag-zero tag-zero-row">{formatINR(0)}</span>
        </p>
        {/* Read out and copied as "We earn ₹X from partners"; drawn with the amount in the right-hand column. */}
        <p className="flex items-baseline gap-x-1 py-1 text-ink-muted">
          <span>We earn</span>{' '}
          <span className="price order-last ml-auto pl-2 text-amount font-semibold text-ink">
            {formatINR(tripEarning(trip, cityId))}
          </span>{' '}
          <span>from partners</span>
        </p>
      </div>

      <div aria-hidden="true" className="lane" />

      {/* One row, the primary three times as wide; two rows when the card is too narrow for both.
          !px-2.5: at 10px the pair needs 288px, and a 360px phone leaves 292 (328 less 4 of outline and 32 of padding). */}
      <div className="flex flex-wrap gap-2 p-4">
        <Button
          href={whatsappLink({ travellerType, cityId, budget, trip })}
          target="_blank"
          className="flex-[3_1_auto] !px-2.5"
        >
          <Icon name="whatsapp" /> Plan on WhatsApp<span className="sr-only">: {trip.title}</span>
        </Button>
        <Button variant="secondary" className="flex-auto !px-2.5" onClick={() => openCallback(trip)}>
          Call me back<span className="sr-only"> about {trip.title}</span>
        </Button>
      </div>
    </article>
  );
}
