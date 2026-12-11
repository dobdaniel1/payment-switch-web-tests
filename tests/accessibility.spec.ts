import AxeBuilder from '@axe-core/playwright';
import { ConsolePage } from '../pages/console.js';
import { expect, test } from './fixtures.js';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function violations(page: import('@playwright/test').Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return violations.map((v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length})`);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility, ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test(`Check that the sign-in page meets WCAG 2.1 AA in the ${colorScheme} theme`, async ({ page }) => {
      await new ConsolePage(page).open();
      await expect(page.getByTestId('operator-key')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test(`Check that the console with transactions meets WCAG 2.1 AA in the ${colorScheme} theme`, async ({ console, page, terminalId }) => {
      await console.send(terminalId);
      await console.send(terminalId, { amount: 10051 });
      expect(await violations(page)).toEqual([]);
    });
  });
}

test('Check that every form field, host control and button has an accessible name', async ({ console, page }) => {
  // A wrapping label also takes the field's value into its name ("PAN 4111..."), so match the start.
  const fields = ['Type', 'PAN', 'Expiry (YYMM)', 'Amount (minor units)', 'Terminal ID', 'STAN'];
  for (const name of [...fields, 'Issuer host A status', 'Backup processor status']) {
    await expect(page.getByLabel(name)).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close batch' })).toBeVisible();
});
