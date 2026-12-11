import { ConsolePage } from '../pages/console.js';
import { expect, OPERATOR_KEY, test } from './fixtures.js';

test.describe('operator sign-in', () => {
  test('Check that a wrong operator key is refused and the console stays hidden', async ({ page }) => {
    const console = await new ConsolePage(page).open();
    await console.signIn('not-the-key');
    await expect(console.signInError).toHaveText('That key was not accepted.');
    await expect(console.transactions).toBeHidden();
    await expect(console.keyField).toBeFocused();
  });

  test('Check that the operator key field masks what is typed and is not autofilled', async ({ page }) => {
    const console = await new ConsolePage(page).open();
    await expect(console.keyField).toHaveAttribute('type', 'password');
    await expect(console.keyField).toHaveAttribute('autocomplete', 'off');
  });

  test('Check that an operator can sign in with the keyboard alone (type key, Tab, Enter) and see the console', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'no hardware keyboard on a phone');
    test.skip(browserName === 'webkit', 'Safari tabs to form fields only, not buttons, by default');
    const console = await new ConsolePage(page).open();
    await expect(console.keyField).toBeFocused();
    await page.keyboard.type(OPERATOR_KEY);
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('sign-in')).toBeFocused();
    await page.keyboard.press('Enter');
    await console.expectSignedIn();
  });

  test('Check that the operator key survives a reload but stays out of local storage, cookies, the URL and new sessions', async ({
    console,
    page,
    browser,
  }) => {
    await page.reload();
    await console.expectSignedIn();

    const stored = await page.evaluate(() => ({
      local: JSON.stringify(localStorage),
      session: sessionStorage.getItem('operatorKey'),
      cookies: document.cookie,
      url: location.href,
    }));
    expect(stored.session).toBe(OPERATOR_KEY);
    for (const place of [stored.local, stored.cookies, stored.url]) {
      expect(place).not.toContain(OPERATOR_KEY);
    }

    const other = await browser.newContext();
    const fresh = await new ConsolePage(await other.newPage()).open();
    await expect(fresh.keyField).toBeVisible();
    await other.close();
  });

  test('Check that an operator whose key is revoked mid-session is sent back to sign-in and the key is cleared', async ({ console, page }) => {
    // Mocked, so no real batch is closed under tests running in parallel.
    await page.route('**/v1/settlement/batches', (route) =>
      route.fulfill({ status: 401, json: { detail: 'Missing or invalid API key' } }),
    );
    await page.getByTestId('close-batch').click();
    await expect(console.signInError).toHaveText('That key was not accepted.');
    await expect(console.keyField).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('operatorKey'))).toBeNull();
  });
});
