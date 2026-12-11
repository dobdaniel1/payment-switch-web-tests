import { ConsolePage } from '../pages/console.js';
import { expect, OPERATOR_KEY, test } from './fixtures.js';

// Fixed data so screenshots change only when the console does. Run in the Linux Playwright image
// (npm run test:visual) so fonts match CI.
const HOSTS = [
  { id: 'host-a', name: 'Issuer host A', status: 'up' },
  { id: 'host-b', name: 'Issuer host B', status: 'down' },
  { id: 'host-c', name: 'Backup processor', status: 'up' },
  { id: 'host-d', name: 'Domestic scheme host', status: 'timeout' },
];
const txn = (rrn: string, status: string, code: string, message: string, amount: number) => ({
  id: `00000000-0000-0000-0000-${rrn}`,
  created_at: '2026-12-10T09:30:00Z',
  type: 'purchase',
  pan_masked: '411111******1111',
  amount,
  rrn,
  host_id: 'host-a',
  response_code: code,
  response_message: message,
  status,
  batch_id: null,
});
const TRANSACTIONS = [
  txn('000000000003', 'APPROVED', '00', 'Approved', 12345),
  txn('000000000002', 'DECLINED', '51', 'Insufficient funds', 10051),
  txn('000000000001', 'REVERSED', '00', 'Approved', 2500),
];

test.describe('visual', { tag: '@visual' }, () => {
  test.use({ timezoneId: 'UTC', locale: 'en-GB' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Chromium engines only (desktop and Pixel)');

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`Check that the sign-in page looks unchanged in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await new ConsolePage(page).open();
      await expect(page).toHaveScreenshot(`sign-in-${colorScheme}.png`, { fullPage: true });
    });

    test(`Check that the console with transactions looks unchanged in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.route('**/v1/hosts', (r) => r.fulfill({ json: HOSTS }));
      await page.route('**/v1/transactions?**', (r) => r.fulfill({ json: TRANSACTIONS }));
      const console = await new ConsolePage(page).open();
      await console.signIn(OPERATOR_KEY);
      await expect(console.row('000000000003')).toBeVisible();
      await expect(page).toHaveScreenshot(`console-${colorScheme}.png`, {
        fullPage: true,
        mask: [page.getByTestId('stan')],
      });
    });
  }
});
