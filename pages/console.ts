import { expect, type Locator, type Page } from '@playwright/test';

export type Sale = {
  pan?: string;
  amount?: number;
  expiry?: string;
  type?: 'purchase' | 'refund';
};

/** The switch console: operator sign-in, send form, hosts and transactions. */
export class ConsolePage {
  readonly keyField: Locator;
  readonly signInError: Locator;
  readonly result: Locator;
  readonly batchResult: Locator;
  readonly transactions: Locator;
  readonly rows: Locator;
  readonly showOlder: Locator;

  constructor(readonly page: Page) {
    this.keyField = page.getByTestId('operator-key');
    this.signInError = page.getByTestId('sign-in-error');
    this.result = page.getByTestId('result');
    this.batchResult = page.getByTestId('batch-result');
    this.transactions = page.getByTestId('transactions');
    this.rows = this.transactions.locator('tr');
    this.showOlder = page.getByTestId('show-older');
  }

  async open() {
    await this.page.goto('/');
    return this;
  }

  async signIn(key: string) {
    await this.keyField.fill(key);
    await this.page.getByTestId('sign-in').click();
    return this;
  }

  async expectSignedIn() {
    await expect(this.page.getByTestId('host-host-a')).toBeVisible();
  }

  /** Sends from the form and waits for the switch's answer. */
  async send(terminalId: string, sale: Sale = {}) {
    const form = this.page;
    await form.getByTestId('type').selectOption(sale.type ?? 'purchase');
    await form.getByTestId('pan').fill(sale.pan ?? '4111111111111111');
    await form.getByTestId('expiry').fill(sale.expiry ?? futureExpiry());
    await form.getByTestId('amount').fill(String(sale.amount ?? 10000));
    await form.getByTestId('terminal-id').fill(terminalId);
    const answered = this.page.waitForResponse(
      (r) => r.url().endsWith('/v1/transactions') && r.request().method() === 'POST',
    );
    await form.getByTestId('send').click();
    await answered;
    await expect(this.result).not.toBeEmpty();
    return this;
  }

  /** RRN from the result line, as in "APPROVED 00 Approved | RRN 633918000001". */
  async lastRrn() {
    const text = (await this.result.textContent()) ?? '';
    const rrn = /RRN (\d{12})/.exec(text)?.[1];
    expect(rrn, `no RRN in "${text}"`).toBeTruthy();
    return rrn!;
  }

  row(rrn: string) {
    return this.page.getByTestId(`txn-${rrn}`);
  }

  async setHost(hostId: string, status: 'up' | 'down' | 'timeout') {
    const saved = this.page.waitForResponse(
      (r) => r.url().endsWith(`/v1/hosts/${hostId}`) && r.request().method() === 'PATCH',
    );
    await this.page.getByTestId(`host-status-${hostId}`).selectOption(status);
    await saved;
  }
}

export function futureExpiry() {
  const d = new Date();
  return `${String((d.getFullYear() + 2) % 100).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}`;
}
