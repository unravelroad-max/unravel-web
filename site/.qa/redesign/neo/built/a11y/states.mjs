// Every UI state the audit covers, as { name, phoneOnly?, setup(browser, view, theme) -> page }.
import { open, sleep } from './lib.mjs';

const callback = async (page) => {
  await page.getByRole('button', { name: 'Call me back', exact: true }).first().click();
  await page.waitForSelector('dialog[open] input[name="name"]');
  await page.waitForTimeout(350);
};

export const STATES = [
  // First visit: the intro is playing (frozen 1.6 s in would hide timing problems, so this is the live intro about 1.2 s in).
  { name: 'intro', setup: (b, view, theme) => open(b, { view, theme, onboarded: false, url: '/', wait: 1200 }) },
  {
    name: 'popup-1-who',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme, onboarded: false });
      await page.waitForSelector('dialog[open]');
      await page.waitForTimeout(350);
      return page;
    },
  },
  {
    name: 'popup-2-city',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme, onboarded: false });
      await page.waitForSelector('dialog[open]');
      await page.getByRole('button', { name: /Solo/ }).click();
      await page.waitForSelector('#onboarding-city');
      await page.waitForTimeout(350);
      return page;
    },
  },
  {
    name: 'popup-3-budget',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme, onboarded: false });
      await page.waitForSelector('dialog[open]');
      await page.getByRole('button', { name: /Solo/ }).click();
      await page.getByRole('button', { name: 'Next' }).click();
      await page.waitForSelector('#onboarding-budget');
      await page.waitForTimeout(350);
      return page;
    },
  },
  { name: 'home', setup: (b, view, theme) => open(b, { view, theme }) },
  { name: 'solo-20000', setup: (b, view, theme) => open(b, { view, theme, url: '/?loader=off&for=solo&budget=20000' }) },
  { name: 'solo-5000-empty', setup: (b, view, theme) => open(b, { view, theme, url: '/?loader=off&for=solo&budget=5000' }) },
  { name: 'corporate', setup: (b, view, theme) => open(b, { view, theme, url: '/?loader=off&for=corporate' }) },
  {
    name: 'show-all',
    phoneOnly: true,
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      await page.getByRole('button', { name: /Show all/ }).click();
      await page.waitForTimeout(400);
      return page;
    },
  },
  {
    name: 'callback-empty',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      await callback(page);
      return page;
    },
  },
  {
    name: 'callback-invalid',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      await callback(page);
      await page.fill('input[name="phone"]', '12345');
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.waitForTimeout(300);
      return page;
    },
  },
  {
    name: 'callback-sending',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      // Hold the real request so the "Sending…" state stays on screen; the server's own 503 is then let through.
      await page.route('**/api/callback', async (route) => {
        await sleep(6000);
        await route.continue().catch(() => {});
      });
      await callback(page);
      await page.fill('input[name="name"]', 'Asha Rao');
      await page.fill('input[name="phone"]', '9876543210');
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.waitForTimeout(400);
      return page;
    },
  },
  {
    name: 'callback-not-sent',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      await callback(page);
      await page.fill('input[name="name"]', 'Asha Rao');
      await page.fill('input[name="phone"]', '9876543210');
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.waitForSelector('dialog[open] [role="alert"]');
      await page.waitForTimeout(400);
      return page;
    },
  },
  {
    name: 'callback-from-trip',
    setup: async (b, view, theme) => {
      const page = await open(b, { view, theme });
      await page.locator('#trips article button').first().click();
      await page.waitForSelector('dialog[open] input[name="name"]');
      await page.waitForTimeout(350);
      return page;
    },
  },
];
