'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { usePrefs } from '@/lib/prefs';
import { WHATSAPP_IS_PLACEHOLDER, whatsappLink } from '@/lib/whatsapp';

// Dialogs open with showModal(), so they and their backdrop always sit above this.
export function FloatingWhatsApp() {
  const { travellerType, cityId, budget } = usePrefs();
  // Below xl the button would sit on working controls and on the bill's amounts, so it shows only where the page
  // has no WhatsApp button of its own and no amount on screen: not while the hero, How we earn, Trips or Meet-ups
  // is in view.
  // From xl up it stands in the page margin, clear of the content column, and is always shown (the xl: classes).
  const [clear, setClear] = useState(false);

  // Meet-ups comes and goes with the traveller type, so the sections are looked up again when it changes.
  useEffect(() => {
    const sections = [
      document.getElementById('hero-title')?.closest('section'),
      document.getElementById('how-we-earn'),
      document.getElementById('trips'),
      document.getElementById('meet-ups'),
    ];
    const inView = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target);
          else inView.delete(entry.target);
        }
        setClear(inView.size === 0);
      },
      // What is behind the stuck top bar (64px on a phone) is not in view.
      { rootMargin: '-64px 0px 0px 0px' },
    );
    for (const section of sections) if (section) observer.observe(section);
    return () => observer.disconnect();
  }, [travellerType]);

  return (
    <a
      href={whatsappLink({ travellerType, cityId, budget })}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={WHATSAPP_IS_PLACEHOLDER ? 'Plan on WhatsApp (number not set yet)' : 'Plan on WhatsApp'}
      // An orange block that stays round: the outline, a hard shadow, and a press that moves it into the shadow.
      // Focused, it lies flat on a pale halo wide enough to show on both sides of the ring, so the ring also reads
      // over the deep footer, where Tab reaches this button.
      // Hidden with opacity and visibility, never transform (the press uses it): invisible, it takes no tap and no focus.
      className={`fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full border-control border-ink bg-accent text-accent-ink shadow-control transition-[background-color,transform,box-shadow,opacity,visibility] duration-micro ease-out hover:bg-accent-hover focus-visible:shadow-[0_0_0_9px_var(--ground-alt)] active:translate-x-[var(--press)] active:translate-y-[var(--press)] active:bg-accent-pressed active:shadow-none ${
        clear ? '' : 'invisible opacity-0 xl:visible xl:opacity-100'
      }`}
    >
      {/* PLACEHOLDER: the dashed ring shows only until NEXT_PUBLIC_WHATSAPP_NUMBER is set: until then the link carries
          no number and WhatsApp asks the person to choose a contact. It sits inside the circle, so it also shows over the deep footer and leaves the
          outline free for keyboard focus; the hero note carries the words. */}
      {WHATSAPP_IS_PLACEHOLDER && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-full border-2 border-dashed border-accent-ink"
        />
      )}
      <Icon name="whatsapp" size={28} />
    </a>
  );
}
