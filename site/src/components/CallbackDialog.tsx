'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  CALLBACK_TIMES,
  NAME_MAX,
  cleanName,
  cleanPhone,
  type CallbackField,
  type CallbackTime,
} from '@/app/api/callback/validate';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { usePrefs } from '@/lib/prefs';
import type { Trip } from '@/lib/types';
import { useUI } from '@/lib/ui';
import { whatsappLink } from '@/lib/whatsapp';

// "Call me back". Open it from anywhere with useUI().openCallback(trip?).
export function CallbackDialog() {
  const { callbackOpen, callbackTrip, closeCallback } = useUI();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (callbackOpen && !el.open) {
      el.showModal();
      // showModal() would focus the close button, the first control in the dialog.
      el.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    } else if (!callbackOpen && el.open) {
      el.close();
    }
  }, [callbackOpen]);

  // Scroll lock, as in the onboarding pop-up. The stable gutter keeps the page from shifting when the scrollbar goes.
  useEffect(() => {
    if (!callbackOpen) return;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    root.style.scrollbarGutter = 'stable';
    return () => {
      root.style.overflow = '';
      root.style.scrollbarGutter = '';
    };
  }, [callbackOpen]);

  return (
    // onClose also fires for Escape, so every way of closing goes through closeCallback.
    <dialog ref={dialog} className="ur-dialog" aria-labelledby="callback-title" onClose={closeCallback}>
      {/* Mounted only while open: each opening starts with an empty form. */}
      {callbackOpen && <CallbackForm trip={callbackTrip} close={() => dialog.current?.close()} />}
    </dialog>
  );
}

// 'sent' is set in one place only: after the API answered 2xx with { ok: true }.
type Status = 'idle' | 'sending' | 'sent' | 'not_configured' | 'failed';

// A field's error: the alert icon and the message, never colour alone.
const errorText = 'mt-2 flex items-center gap-1.5 text-sm font-semibold text-danger';

const TIME_TEXT: Record<CallbackTime, string> = {
  morning: 'in the morning',
  afternoon: 'in the afternoon',
  evening: 'in the evening',
  anytime: 'at any time of day',
};

function CallbackForm({ trip, close }: { trip: Trip | null; close: () => void }) {
  const { travellerType, cityId, budget } = usePrefs();
  const id = useId();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [time, setTime] = useState<CallbackTime>('anytime');
  const [invalid, setInvalid] = useState<CallbackField[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const sentHeading = useRef<HTMLParagraphElement>(null);
  const notSent = useRef<HTMLDivElement>(null);

  // Move focus to the result: screen readers read it out, and the dialog scrolls to it on a short screen.
  useEffect(() => {
    if (status === 'sent') sentHeading.current?.focus();
    if (status === 'failed' || status === 'not_configured') {
      notSent.current?.focus();
      // Browsers differ on how far focus() scrolls. This puts the whole box on screen, keyboard open or not.
      notSent.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [status]);

  const whatsapp = whatsappLink({ travellerType, cityId, budget, trip: trip ?? undefined });
  const sending = status === 'sending';
  const bad = (field: CallbackField) => invalid.includes(field);
  // A field's error goes as soon as what is typed in it is right; the other field keeps its own.
  const clear = (field: CallbackField) => setInvalid((fields) => fields.filter((f) => f !== field));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const focusFirst = (fields: CallbackField[]) =>
      (form.elements.namedItem(fields[0]) as HTMLElement | null)?.focus();

    const wrong: CallbackField[] = [];
    if (!cleanName(name)) wrong.push('name');
    if (!cleanPhone(phone)) wrong.push('phone');
    setInvalid(wrong);
    if (wrong.length > 0) {
      setStatus('idle');
      focusFirst(wrong);
      return;
    }

    setStatus('sending');
    try {
      const response = await fetch('/api/callback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          time,
          ...(trip ? { tripId: trip.id } : {}),
          context: { travellerType, cityId, budget },
        }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: unknown; fields?: unknown } | null;
      const fields = (Array.isArray(data?.fields) ? data.fields : []).filter(
        (field): field is CallbackField => field === 'name' || field === 'phone',
      );

      if (response.ok && data?.ok === true) {
        setStatus('sent');
      } else if (response.status === 503) {
        setStatus('not_configured');
      } else if (response.status === 400 && fields.length > 0) {
        setInvalid(fields);
        setStatus('idle');
        focusFirst(fields);
      } else {
        setStatus('failed');
      }
    } catch {
      setStatus('failed');
    }
  }

  const typed = cleanPhone(phone) ?? '';

  return (
    <>
      <button
        type="button"
        onClick={close}
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-ink-muted transition-colors duration-micro ease-out hover:bg-hover hover:text-ink active:bg-hover"
      >
        <Icon name="close" title="Close" />
      </button>

      <h2 id="callback-title" className="pr-10 font-display text-[2rem] font-bold leading-none">
        Call me back
      </h2>
      <p className="mt-2 text-ink-muted">{trip ? `About: ${trip.title}` : 'Leave your number. Our team calls you to plan the trip.'}</p>

      {status === 'sent' ? (
        <div className="mt-6">
          <p ref={sentHeading} tabIndex={-1} className="h-title flex items-center gap-2 outline-none">
            <Icon name="check" size={24} className="text-success" /> Request sent
          </p>
          <p className="mt-2">
            We will call{' '}
            <span className="price whitespace-nowrap">
              +91 {typed.slice(0, 5)} {typed.slice(5)}
            </span>{' '}
            {TIME_TEXT[time]}.
          </p>
          <Button variant="secondary" onClick={close} className="mt-6 w-full">
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-6 space-y-5">
          <div>
            <label htmlFor={`${id}-name`} className="label">
              Your name
            </label>
            <input
              id={`${id}-name`}
              name="name"
              type="text"
              autoComplete="name"
              maxLength={NAME_MAX}
              required
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (cleanName(event.target.value)) clear('name');
              }}
              aria-invalid={bad('name')}
              aria-describedby={bad('name') ? `${id}-name-error` : undefined}
              className="field mt-2"
            />
            {bad('name') && (
              <p id={`${id}-name-error`} className={errorText}>
                <Icon name="alert" size={16} /> Enter your name, in letters only.
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${id}-phone`} className="label">
              Mobile number
            </label>
            <div className="mt-2 flex">
              {/* The prefix is part of the field, so it carries the field's border, error state included. */}
              <span
                aria-hidden="true"
                className={`flex min-h-12 items-center rounded-l-control border-r-0 bg-surface-sunken px-3 font-display text-lg font-semibold tabular-nums ${
                  bad('phone') ? 'border-2 border-danger' : 'border-control border-edge'
                }`}
              >
                +91
              </span>
              <input
                id={`${id}-phone`}
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  if (cleanPhone(event.target.value)) clear('phone');
                }}
                aria-invalid={bad('phone')}
                aria-describedby={`${id}-phone-help`}
                className="field rounded-l-none font-display text-lg font-semibold tabular-nums"
              />
            </div>
            <p id={`${id}-phone-help`} className={bad('phone') ? errorText : 'mt-2 text-sm text-ink-muted'}>
              {bad('phone') ? (
                <>
                  <Icon name="alert" size={16} /> Enter a 10-digit Indian mobile number.
                </>
              ) : (
                'Indian mobile, 10 digits.'
              )}
            </p>
          </div>

          <fieldset>
            <legend className="label">Best time to call</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {CALLBACK_TIMES.map((option) => (
                <label key={option.value} className="relative">
                  <input
                    type="radio"
                    name="time"
                    value={option.value}
                    checked={time === option.value}
                    onChange={() => setTime(option.value)}
                    className="peer sr-only"
                  />
                  {/* Selected is dark blue, not orange: the submit button is the only orange in the dialog. */}
                  <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-control border-control border-edge px-2 font-display text-[1.0625rem] font-semibold transition-colors duration-micro ease-out hover:bg-hover peer-checked:border-ink peer-checked:bg-ink peer-checked:text-surface peer-focus-visible:outline peer-focus-visible:outline-[length:var(--ring-width)] peer-focus-visible:outline-offset-[var(--ring-offset)] peer-focus-visible:outline-ink">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {(status === 'failed' || status === 'not_configured') && (
            <div
              ref={notSent}
              tabIndex={-1}
              role="alert"
              className="rounded-control border-2 border-danger bg-surface p-4 outline-none"
            >
              <p className="flex items-center gap-2 font-semibold text-danger">
                <Icon name="alert" /> Your request was not sent.
              </p>
              <p className="mt-1 text-sm">
                {status === 'not_configured'
                  ? 'Call-backs are not switched on yet. Message us on WhatsApp instead.'
                  : 'Try again, or message us on WhatsApp.'}
              </p>
              <Button
                variant={status === 'not_configured' ? 'primary' : 'secondary'}
                href={whatsapp}
                target="_blank"
                className="mt-3 w-full"
              >
                <Icon name="whatsapp" /> Plan on WhatsApp
              </Button>
            </div>
          )}

          {/* With no webhook, trying again cannot work, so WhatsApp becomes the only action. */}
          {status !== 'not_configured' && (
            // aria-disabled, not disabled: a disabled button drops focus to the page. submit() ignores a second press.
            <>
              {/* Dimmed less than other inactive buttons (55%): "Sending…" is the only sign that the request is on its way, so it must stay readable. */}
              <Button type="submit" size="lg" aria-disabled={sending} className="w-full aria-disabled:!opacity-80">
                <Icon name="phone" /> {sending ? 'Sending…' : status === 'failed' ? 'Try again' : 'Call me back'}
              </Button>
              <p className="text-sm text-ink-muted">By sending this, you ask us to call you on this number.</p>
            </>
          )}
          {/* Always in the page, so that a screen reader hears the text arrive. */}
          <span role="status" className="sr-only">
            {sending ? 'Sending your request' : ''}
          </span>
        </form>
      )}
    </>
  );
}
