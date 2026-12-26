import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const lead = { name: 'Asha Verma', phone: '98765 43210', time: 'evening' };

const post = (body: unknown, contentType = 'application/json') =>
  POST(
    new Request('http://localhost/api/callback', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/callback', () => {
  it('answers 400 for bad input, and names the fields', async () => {
    const response = await post({ ...lead, phone: '12345' });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: 'invalid', fields: ['phone'] });
  });

  it('answers 400 for a body that is not JSON', async () => {
    expect((await post('name=Asha', 'application/x-www-form-urlencoded')).status).toBe(400);
    expect((await post('{not json')).status).toBe(400);
  });

  it('answers 503 and sends nothing when no webhook is set', async () => {
    vi.stubEnv('CALLBACK_WEBHOOK_URL', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await post(lead);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, error: 'not_configured' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 200 only after the webhook accepted the cleaned lead', async () => {
    vi.stubEnv('CALLBACK_WEBHOOK_URL', 'https://hooks.example/lead');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const response = await post({ ...lead, name: '  Asha   Verma ' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://hooks.example/lead');
    expect(JSON.parse(init.body)).toMatchObject({
      name: 'Asha Verma',
      phone: '+919876543210',
      preferredTime: 'evening',
      tripId: null,
    });
  });

  it('forwards the visitor\'s choices, and null for any it was not given or does not know', async () => {
    vi.stubEnv('CALLBACK_WEBHOOK_URL', 'https://hooks.example/lead');
    const fetchMock = vi.fn().mockImplementation(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const sent = () => JSON.parse(fetchMock.mock.calls.at(-1)![1].body);

    expect((await post({ ...lead, context: { travellerType: 'corporate', cityId: 'mumbai', budget: 20000 } })).status).toBe(200);
    expect(sent()).toMatchObject({ travellerType: 'corporate', cityId: 'mumbai', budget: 20000 });

    expect((await post(lead)).status).toBe(200);
    expect(sent()).toMatchObject({ travellerType: null, cityId: null, budget: null });

    // A value that is not ours never reaches the webhook, and does not cost the team the lead.
    expect((await post({ ...lead, context: { travellerType: 'solo', cityId: '=HYPERLINK("x")', budget: '20000' } })).status).toBe(200);
    expect(sent()).toMatchObject({ phone: '+919876543210', travellerType: 'solo', cityId: null, budget: null });
    expect(fetchMock.mock.calls.at(-1)![1].body).not.toContain('HYPERLINK');
  });

  it('answers 502 when the webhook refuses or cannot be reached, without logging the phone number', async () => {
    vi.stubEnv('CALLBACK_WEBHOOK_URL', 'https://hooks.example/lead');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    expect((await post(lead)).status).toBe(502);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to parse URL from https://hooks.example/lead')));
    expect((await post(lead)).status).toBe(502);

    const logged = log.mock.calls.flat().join(' ');
    expect(logged).toContain('xxxxxxxx10');
    expect(logged).not.toContain('9876543210');
    expect(logged).not.toContain('hooks.example');
  });
});
