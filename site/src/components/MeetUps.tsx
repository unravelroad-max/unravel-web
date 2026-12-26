'use client';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { meetups } from '@/data/meetups';
import { usePrefs } from '@/lib/prefs';
import type { MeetUp } from '@/lib/types';
import { whatsappLink } from '@/lib/whatsapp';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2027-02-12" to "12 Feb 2027", by hand: Intl output can differ between server and browser.
function day(iso: string, withYear = false): string {
  const [year, month, date] = iso.split('-').map(Number);
  return `${date} ${MONTHS[month - 1]}${withYear ? ` ${year}` : ''}`;
}

// Meet travellers on your route. Shown for All and Solo only. No join flow in v1: the action is a WhatsApp chat.
export function MeetUps() {
  const { travellerType, cityId, budget } = usePrefs();
  if (travellerType === 'couple' || travellerType === 'corporate') return null;

  const ask = (meetup: MeetUp) =>
    whatsappLink({
      travellerType,
      cityId,
      budget,
      note: `Meet-up: ${meetup.route}, ${day(meetup.from)} to ${day(meetup.to, true)}`,
    });

  return (
    <section id="meet-ups" aria-labelledby="meet-ups-heading" className="section">
      <div className="container-road">
        <h2 id="meet-ups-heading" className="h-section">
          Meet travellers on your route
        </h2>
        <p className="mt-3 max-w-xl text-lead">
          <strong className="font-semibold">Own room always.</strong> Sharing a stay only if you choose.
        </p>

        {/* Rows on the page, not cards. From lg the list is one grid and each row borrows its columns,
            so dates, routes, counts and buttons line up down the list. */}
        <ul className="mt-6 lg:grid lg:grid-cols-[9rem_1fr_auto_auto] lg:gap-x-[var(--grid-gap)]">
          {meetups.map((meetup) => (
            <li key={meetup.id} className="lg:col-span-4 lg:grid lg:grid-cols-subgrid lg:items-center">
              <div aria-hidden="true" className="lane lg:col-span-4" />
              <p className="label pt-5 lg:pt-0">
                <time dateTime={meetup.from}>{day(meetup.from)}</time> to{' '}
                <time dateTime={meetup.to}>{day(meetup.to, true)}</time>
              </p>
              <h3 className="h-title mt-1 lg:mt-0">{meetup.route}</h3>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 lg:mt-0">
                <span>
                  <span className="price text-xl leading-none">{meetup.travellers}</span>
                  {meetup.travellers === 1 ? ' traveller' : ' travellers'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Icon name="check" size={16} />
                  ID verified
                </span>
              </p>
              <Button
                variant="secondary"
                href={ask(meetup)}
                target="_blank"
                className="mb-5 mt-4 w-full sm:w-auto lg:mt-5"
              >
                <Icon name="whatsapp" /> Ask on WhatsApp
                <span className="sr-only">about {meetup.route}</span>
              </Button>
            </li>
          ))}
        </ul>
        {/* No lane after the last row: the next section's own line closes the list. */}

        {/* PLACEHOLDER: the routes and counts are dummy (src/data/meetups.ts), and the page says so. */}
        <p className="mt-4 text-sm text-ink-muted">Sample routes for now. Ask us which routes are open.</p>
      </div>
    </section>
  );
}
