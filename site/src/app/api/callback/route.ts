import { NextResponse } from 'next/server';
import { trips } from '@/data/trips';
import { SITE } from '@/lib/site';
import { maskPhone, validateCallback } from './validate';

const WEBHOOK_TIMEOUT_MS = 8000;

// POST only: Next answers 405 for every other method because nothing else is exported.
// Never answers 2xx unless the webhook accepted the lead.
export async function POST(request: Request) {
  // Browsers cannot send JSON to another site without a preflight, so this also stops cross-site form posts.
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return NextResponse.json({ ok: false, error: 'invalid', fields: [] }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid', fields: [] }, { status: 400 });
  }

  const result = validateCallback(body);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: 'invalid', fields: result.fields }, { status: 400 });
  }
  const { lead } = result;

  const webhook = process.env.CALLBACK_WEBHOOK_URL;
  if (!webhook) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }

  let failure: string;
  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: lead.name,
        phone: `+91${lead.phone}`,
        preferredTime: lead.time,
        tripId: lead.tripId ?? null,
        tripTitle: trips.find((t) => t.id === lead.tripId)?.title ?? null,
        travellerType: lead.travellerType ?? null,
        cityId: lead.cityId ?? null,
        budget: lead.budget ?? null,
        source: SITE.domain,
        receivedAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
    if (response.ok) return NextResponse.json({ ok: true });
    failure = `webhook answered ${response.status}`;
  } catch (error) {
    // The error's name only (TimeoutError, TypeError): its message can carry the webhook URL.
    failure = error instanceof Error ? error.name : 'unknown error';
  }

  // The phone number is personal data: only its last two digits reach the log.
  console.error(`[callback] lead not delivered (phone ${maskPhone(lead.phone)}): ${failure}`);
  return NextResponse.json({ ok: false, error: 'webhook_failed' }, { status: 502 });
}
