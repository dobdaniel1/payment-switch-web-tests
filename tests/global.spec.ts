import { expect, test, transactionsFor } from './fixtures.js';

// Host status and the settlement batch are shared by everyone on the switch, so these tests run
// on their own, one at a time (npm run test:global).
test.describe('host controls and settlement', { tag: '@global' }, () => {
  test.afterEach(async ({ api }) => {
    for (const host of ['host-a', 'host-b', 'host-c', 'host-d']) {
      await api.patch(`/v1/hosts/${host}`, { data: { status: 'up' } });
    }
  });

  test('Check that a purchase fails over to the backup host when the primary is set down', async ({ console, terminalId }) => {
    await console.setHost('host-a', 'down');
    await console.send(terminalId);
    await expect(console.result).toContainText('APPROVED');
    await expect(console.row(await console.lastRrn())).toContainText('host-c');
  });

  test('Check that a purchase is reversed on a host that times out and then approved by the backup', async ({
    console,
    terminalId,
    api,
  }) => {
    await console.setHost('host-a', 'timeout');
    await console.send(terminalId);
    await expect(console.result).toContainText('APPROVED');
    await expect(console.row(await console.lastRrn())).toContainText('host-c');
    const [txn] = await transactionsFor(api, terminalId);
    expect(txn.attempts).toEqual([
      { host: 'host-a', result: 'timeout', reversal_sent: true },
      { host: 'host-c', result: '00' },
    ]);
  });

  test('Check that a reversal waits while its host is down and is delivered on retry', async ({
    console,
    terminalId,
    page,
  }) => {
    await console.send(terminalId);
    const row = console.row(await console.lastRrn());
    await console.setHost('host-a', 'down');
    await row.getByTestId('reverse').click();
    await expect(row).toContainText('REVERSAL_PENDING');

    await console.setHost('host-a', 'up');
    await page.getByTestId('retry-reversals').click();
    await expect(console.batchResult).toHaveText(/Reversals delivered: [1-9]\d*, still pending: 0/);
    await expect(row).toContainText('REVERSED');
  });

  test('Check that closing the batch settles approvals and removes their Reverse button', async ({
    console,
    terminalId,
    page,
  }) => {
    await console.send(terminalId, { amount: 4200 });
    const row = console.row(await console.lastRrn());
    await expect(row.getByTestId('reverse')).toBeVisible();
    await page.getByTestId('close-batch').click();
    await expect(console.batchResult).toHaveText(/Batch closed: \d+ transactions, 566: net/);
    await expect(row.getByTestId('reverse')).toHaveCount(0);
  });
});
