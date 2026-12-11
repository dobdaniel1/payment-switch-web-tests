import { expect, test, transactionsFor } from './fixtures.js';

// The switch's failure answers, mocked at the network layer so each can be shown on demand.
test.describe('when the switch has trouble', () => {
  test('Check that a deadline timeout (503) from the switch is shown to the operator', async ({ console, page, terminalId }) => {
    await page.route('**/v1/transactions', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 503,
            json: { detail: 'The switch did not finish in time. Retry with the same terminal and STAN, or reverse by terminal and STAN.' },
          })
        : route.fallback(),
    );
    await console.send(terminalId);
    await expect(console.result).toContainText('Error: The switch did not finish in time');
  });

  test('Check that a lost answer keeps the STAN, so the retry comes back as a duplicate and the card is charged once', async ({
    console,
    page,
    terminalId,
    api,
  }) => {
    const stan = await page.getByTestId('stan').inputValue();
    // The switch commits the sale but the answer is lost on the way back.
    await page.route('**/v1/transactions', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await route.fetch();
      await route.abort('connectionreset');
    });
    await console.page.getByTestId('terminal-id').fill(terminalId);
    await console.page.getByTestId('send').click();
    await expect(console.result).toContainText('Error');
    await expect(page.getByTestId('stan')).toHaveValue(stan);

    await page.unroute('**/v1/transactions');
    await console.send(terminalId);
    await expect(console.result).toContainText('duplicate');
    expect(await transactionsFor(api, terminalId)).toHaveLength(1);
  });

  test('Check that an HTML error page from a proxy (502) still shows a readable message', async ({ console, page, terminalId }) => {
    await page.route('**/v1/transactions', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 502, contentType: 'text/html', body: '<html><body>Bad Gateway</body></html>' })
        : route.fallback(),
    );
    await console.send(terminalId);
    await expect(console.result).toHaveText(/^Error: .+/);
    await expect(console.result).not.toContainText('undefined');
  });

  test('Check that a slow transaction list (1.5 s) still shows the new row', async ({ console, page, terminalId }) => {
    await page.route('**/v1/transactions?**', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.fallback();
    });
    await console.send(terminalId);
    await expect(console.row(await console.lastRrn())).toBeVisible({ timeout: 10_000 });
  });
});
