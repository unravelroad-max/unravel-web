'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { BudgetSlider } from '@/components/HeroBudget';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cities } from '@/data/cities';
import { usePrefs } from '@/lib/prefs';
import { formatINR } from '@/lib/pricing';
import { perPerson } from '@/lib/site';
import type { TravellerFilter, TravellerType } from '@/lib/types';
import { useUI } from '@/lib/ui';

const WHO: { type: TravellerType; label: string; hint: string; icon: IconName }[] = [
  { type: 'solo', label: 'Solo', hint: 'Just me', icon: 'user' },
  { type: 'couple', label: 'Couple', hint: 'Two of us', icon: 'users' },
  { type: 'corporate', label: 'Corporate team', hint: 'An office offsite', icon: 'briefcase' },
];
/** How long a first-time visitor sees the page after the intro before the pop-up opens over it. */
const FIRST_VISIT_DELAY_MS = 400;
const QUESTIONS = ['Who is travelling?', 'Which city are you leaving from?', 'What is your budget?'];

/** True for a pointer event on the backdrop: it targets the <dialog> itself but lands outside its box. */
function onBackdrop(e: MouseEvent<HTMLDialogElement>): boolean {
  const box = e.currentTarget.getBoundingClientRect();
  return (
    e.target === e.currentTarget &&
    (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
  );
}

/** First-visit pop-up: who is travelling, from which city, budget. Reopened by "Personalise". */
export function OnboardingDialog() {
  const { onboardingOpen, closeOnboarding } = useUI();
  const { hasOnboarded } = usePrefs();
  const ref = useRef<HTMLDialogElement>(null);
  // A drag that starts on the slider and ends on the backdrop must not close the pop-up.
  const pressedBackdrop = useRef(false);
  // Set by "Show my trips": once the pop-up has closed, the page moves to the trips.
  const showTrips = useRef(false);

  // showModal() gives the focus trap, Escape, the inert page behind and focus return on close.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!onboardingOpen) {
      if (dialog.open) dialog.close();
      return;
    }
    if (dialog.open) return;
    const show = () => {
      dialog.showModal();
      dialog.querySelector('h2')?.focus();
    };
    // "Personalise" opens it at once. On a first visit it opens by itself straight after the intro:
    // wait, so the page is seen for a moment before the pop-up dims it.
    if (hasOnboarded) {
      show();
      return;
    }
    const timer = setTimeout(show, FIRST_VISIT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [onboardingOpen, hasOnboarded]);

  // Scroll lock. The stable gutter keeps the page from shifting when the scrollbar goes.
  useEffect(() => {
    if (!onboardingOpen) return;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    root.style.scrollbarGutter = 'stable';
    return () => {
      root.style.overflow = '';
      root.style.scrollbarGutter = '';
    };
  }, [onboardingOpen]);

  // After the close event, so the dialog's own focus return and the scroll lock above are both out of the way.
  useEffect(() => {
    if (onboardingOpen || !showTrips.current) return;
    showTrips.current = false;
    document.getElementById('trips')?.scrollIntoView();
    // Focus follows the scroll, so the next Tab starts at the trips and screen readers hear the count.
    document.getElementById('trips-count')?.focus({ preventScroll: true });
  }, [onboardingOpen]);

  return (
    <dialog
      ref={ref}
      className="ur-dialog"
      aria-modal="true"
      aria-label="Personalise your trips"
      aria-describedby="onboarding-step"
      onClose={closeOnboarding}
      onPointerDown={(e) => {
        pressedBackdrop.current = onBackdrop(e);
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && onBackdrop(e)) e.currentTarget.close();
      }}
    >
      {/* Mounted per opening, so each opening starts at step one with the current choices. */}
      {onboardingOpen && (
        <Steps
          close={() => ref.current?.close()}
          finish={() => {
            showTrips.current = true;
            ref.current?.close();
          }}
        />
      )}
    </dialog>
  );
}

function Steps({ close, finish }: { close: () => void; finish: () => void }) {
  const prefs = usePrefs();
  // A draft: nothing reaches the page until "Show my trips", so closing early changes nothing.
  const [who, setWho] = useState<TravellerFilter>(prefs.travellerType);
  const [cityId, setCityId] = useState(prefs.cityId);
  const [budget, setBudget] = useState(prefs.budget);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  // Each step swaps the content, so move focus to the new question for keyboard and screen-reader users.
  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  function showMyTrips() {
    prefs.setTravellerType(who);
    prefs.setCityId(cityId);
    prefs.setBudget(budget);
    finish();
  }

  return (
    <div>
      {/* tight: (a phone with its text enlarged) the Close button takes its own line above, so nothing passes the edge.
          wrap-reverse turns the cross axis over, so items-end is the top. */}
      <div className="flex items-start justify-between gap-x-3 tight:flex-wrap-reverse tight:items-end">
        <div>
          {/* On a first visit this pop-up is the first screen, and its backdrop dims the headline: say the promise here. */}
          <p className="mb-4 font-display text-[1.375rem] font-bold leading-tight">
            Door to door trips.{' '}
            <span className="whitespace-nowrap tight:whitespace-normal">
              You pay us <span className="tag-zero">{formatINR(0)}</span>.
            </span>
          </p>
          <p id="onboarding-step" className="label">
            Step {step + 1} of {QUESTIONS.length}
          </p>
          {/* Progress as lane dashes. */}
          <div aria-hidden="true" className="mt-2 flex gap-1.5">
            {QUESTIONS.map((q, i) => (
              <span key={q} className={`h-1 w-8 ${i <= step ? 'bg-ink' : 'bg-line'}`} />
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={close}
          className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center tight:ml-auto justify-center rounded-control text-ink-muted transition-colors duration-micro ease-out hover:bg-hover hover:text-ink active:bg-hover active:text-ink"
        >
          <Icon name="close" title="Close" />
        </button>
      </div>

      {/* Focused by script only, never by Tab, so it shows no ring: a ring here reads as a selected control. */}
      <h2
        ref={heading}
        tabIndex={-1}
        id="onboarding-question"
        className="mt-5 text-balance font-display text-[1.75rem] font-bold leading-tight outline-none"
      >
        {step === 1 ? <label htmlFor="onboarding-city">{QUESTIONS[1]}</label> : QUESTIONS[step]}
      </h2>

      {step === 0 && (
        <div role="group" aria-labelledby="onboarding-question" className="mt-4 grid gap-2">
          {WHO.map(({ type, label, hint, icon }) => (
            <button
              key={type}
              type="button"
              aria-pressed={who === type}
              onClick={() => {
                setWho(type);
                setStep(1);
              }}
              // A block with a hard shadow; pressed, it moves into the shadow, and the chosen one stays pressed.
              // tight: the hint drops under the label instead of pushing the row past the dialog's edge.
              className={`flex min-h-14 items-center gap-x-3 rounded-control border-control border-edge px-4 text-left tight:flex-wrap tight:py-2 transition-[color,background-color,transform,box-shadow] duration-micro ease-out hover:bg-hover focus-visible:shadow-none active:translate-x-[var(--press)] active:translate-y-[var(--press)] active:bg-hover active:shadow-none ${
                who === type ? 'translate-x-[var(--press)] translate-y-[var(--press)] bg-surface-sunken' : 'shadow-control'
              }`}
            >
              <Icon name={icon} size={24} />
              <span className="font-display text-xl font-bold">{label}</span>
              <span className="muted ml-auto text-sm tight:ml-[calc(24px+0.75rem)] tight:basis-full">{hint}</span>
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <select
          id="onboarding-city"
          className="field mt-4"
          value={cityId}
          onChange={(e) => setCityId(e.target.value)}
        >
          {cities.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}
            </option>
          ))}
        </select>
      )}

      {step === 2 && (
        <>
          <p className="muted mt-1 text-sm">From leaving home to coming back.</p>
          <div className="mt-4">
            <BudgetSlider id="onboarding-budget" value={budget} onChange={setBudget} per={perPerson(who)} />
          </div>
        </>
      )}

      {step > 0 && (
        <div className="flex gap-3 pt-6 tight:flex-wrap">
          <Button variant="secondary" onClick={() => setStep(step - 1)}>
            Back
          </Button>
          {step === 1 ? (
            <Button className="flex-1" onClick={() => setStep(2)}>
              Next
            </Button>
          ) : (
            <Button className="flex-1" onClick={showMyTrips}>
              Show my trips
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
