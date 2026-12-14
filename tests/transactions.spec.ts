import { futureExpiry } from '../pages/console.js';
import { expect, test, transactionsFor } from './fixtures.js';

test.describe('sending transactions', () => {
  test('Check that an approved purchase shows its result and a masked row (BIN and last four only)', async ({ console, terminalId }) => {
    await console.send(terminalId, { amount: 12345 });
    await expect(console.result).toContainText('APPROVED 00 Approved');
    const row = console.row(await console.lastRrn());
    await expect(row).toContainText('411111******1111');
    await expect(row).toContainText('123.45');
    await expect(row).toContainText('host-a');
    await expect(row).not.toContainText('4111111111111111');
  });

  const declines = [
    { why: 'an amount ending in 05', amount: 10005, code: '05' },
    { why: 'an amount ending in 51', amount: 10051, code: '51' },
    { why: 'an amount ending in 61', amount: 10061, code: '61' },
    { why: 'an amount ending in 91', amount: 10091, code: '91' },
    { why: 'an expired card', amount: 10000, code: '54', expiry: '2001' },
    { why: 'a PAN failing the Luhn check', amount: 10000, code: '14', pan: '4111111111111112' },
    { why: 'a BIN with no route', amount: 10000, code: '92', pan: '6011000990139424' },
  ];
  for (const d of declines) {
    test(`Check that a purchase with ${d.why} is declined with code ${d.code} and offers no reversal`, async ({ console, terminalId }) => {
      await console.send(terminalId, { amount: d.amount, pan: d.pan, expiry: d.expiry });
      await expect(console.result).toContainText(`DECLINED ${d.code}`);
      await expect(console.row(await console.lastRrn())).toContainText('DECLINED');
      await expect(console.row(await console.lastRrn()).getByTestId('reverse')).toHaveCount(0);
    });
  }

  test('Check that a refund is approved and listed as a refund', async ({ console, terminalId }) => {
    await console.send(terminalId, { type: 'refund', amount: 2500 });
    await expect(console.result).toContainText('APPROVED');
    await expect(console.row(await console.lastRrn())).toContainText('refund');
  });

  test('Check that an operator can reverse an approved purchase from the table and the switch records it as reversed', async ({ console, terminalId, api }) => {
    await console.send(terminalId);
    const row = console.row(await console.lastRrn());
    await row.getByTestId('reverse').click();
    await expect(row).toContainText('REVERSED');
    await expect(row.getByTestId('reverse')).toHaveCount(0);
    expect((await transactionsFor(api, terminalId)).map((t) => t.status)).toEqual(['REVERSED']);
  });

  test('Check that a new STAN is drawn after each sale', async ({ console, terminalId, page }) => {
    const stan = page.getByTestId('stan');
    const first = await stan.inputValue();
    expect(first).toMatch(/^\d{6}$/);
    await console.send(terminalId);
    await expect(stan).not.toHaveValue(first);
  });

  test('Check that a double click on Send charges the card once', async ({ console, terminalId, page, api }) => {
    await page.getByTestId('terminal-id').fill(terminalId);
    await page.getByTestId('expiry').fill(futureExpiry());
    await page.getByTestId('send').dblclick();
    await expect(console.result).toContainText('APPROVED');
    await expect.poll(async () => (await transactionsFor(api, terminalId)).length).toBe(1);
  });

  test('Check that a rejected request names the wrong field without echoing the card number', async ({
    console,
    terminalId,
  }) => {
    await console.send(terminalId, { expiry: '2899' });
    await expect(console.result).toContainText('Error:');
    await expect(console.result).toContainText('expiry');
    await expect(console.result).not.toContainText('4111111111111111');
  });

  test('Check that Show older continues after the last row without repeating one when a sale arrives in between', async ({
    console,
    terminalId,
    page,
    api,
  }) => {
    const sale = (n: number) => ({
      type: 'purchase', pan: '4111111111111111', expiry: futureExpiry(), amount: 10000, currency: '566',
      stan: String(n).padStart(6, '0'), terminal_id: terminalId, merchant_id: 'MERCHANT0000001',
    });
    // One page is 25 rows, so 26 sales make sure there is an older page.
    for (let n = 1; n <= 26; n++) expect((await api.post('/v1/transactions', { data: sale(n) })).ok()).toBeTruthy();
    await page.reload();
    await expect(console.rows).toHaveCount(25);
    // With offset paging this sale would push the last row onto the next page as well.
    expect((await api.post('/v1/transactions', { data: sale(27) })).ok()).toBeTruthy();

    await console.showOlder.click();

    await expect.poll(() => console.rows.count()).toBeGreaterThan(25);
    const ids = await console.rows.evaluateAll((rows) => rows.map((r) => (r as HTMLElement).dataset.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
