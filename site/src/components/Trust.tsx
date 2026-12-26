import type { ReactNode } from 'react';
import { SITE } from '@/lib/site';

const reasons: { title: string; body: ReactNode }[] = [
  {
    title: 'Our group’s own cabs',
    body: (
      <>
        Road travel is by{' '}
        {/* PLACEHOLDER: SITE.cabCompany is not a real name yet, so it is boxed to look unfinished. */}
        <span className="whitespace-nowrap rounded border-control border-dashed border-edge px-1.5">
          {SITE.cabCompany}
        </span>
        , a company in our own group.
      </>
    ),
  },
  {
    title: 'Every traveller ID-verified',
    body: 'Aadhaar and phone are checked before anyone books or joins a meet-up. Nobody is asked for ID while browsing.',
  },
  {
    title: 'Plans built by our team',
    body: 'People on our team build every trip, from your door and back to it.',
  },
];

// Three ruled reasons set on the page: type and lane lines only. No icons, no tiles, no panel.
export function Trust() {
  return (
    <section id="trust" aria-labelledby="trust-heading" className="section">
      <div className="container-road lg:grid lg:grid-cols-[1fr_2fr] lg:gap-x-[var(--split-gap)]">
        <h2 id="trust-heading" className="h-section">
          Why trust us
        </h2>

        <div className="mt-6 lg:mt-0">
          <ul>
            {reasons.map((reason) => (
              <li key={reason.title}>
                <div aria-hidden="true" className="lane" />
                <div className="py-6 lg:grid lg:grid-cols-[16rem_1fr] lg:items-baseline lg:gap-x-[var(--grid-gap)]">
                  <h3 className="h-title">{reason.title}</h3>
                  <p className="mt-2 lg:mt-0">{reason.body}</p>
                </div>
              </li>
            ))}
          </ul>
          {/* No lane after the last row: the footer closes the list. */}
        </div>
      </div>
    </section>
  );
}
