import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { ConsolePage } from '../pages/console.js';

export const OPERATOR_KEY = process.env.SWITCH_OPERATOR_KEY ?? 'local-operator-key';

type Fixtures = {
  /** API client with the operator key, for setup and for checking what the switch holds. */
  api: APIRequestContext;
  /** The console, signed in. */
  console: ConsolePage;
  /** A terminal ID nobody else uses, so tests can run in parallel. */
  terminalId: string;
};

export const test = base.extend<Fixtures>({
  api: async ({ playwright, baseURL }, use) => {
    const api = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Authorization: `Bearer ${OPERATOR_KEY}` },
    });
    await use(api);
    await api.dispose();
  },
  console: async ({ page }, use) => {
    const console = await new ConsolePage(page).open();
    await console.signIn(OPERATOR_KEY);
    await console.expectSignedIn();
    await use(console);
  },
  terminalId: async ({}, use) => {
    await use(`PW${Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0')}`);
  },
});

export { expect };

export type Transaction = {
  id: string;
  terminal_id: string;
  status: string;
  attempts: { host: string; result: string; reversal_sent?: boolean }[];
};

/** Every transaction the switch holds for one terminal. */
export async function transactionsFor(api: APIRequestContext, terminalId: string) {
  const r = await api.get('/v1/transactions', { params: { limit: 500 } });
  expect(r.ok()).toBeTruthy();
  const all = (await r.json()) as Transaction[];
  return all.filter((t) => t.terminal_id === terminalId);
}
