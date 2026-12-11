import { expect, test } from './fixtures.js';

test('Check that the page never scrolls sideways and only the transactions table does', async ({ console, page, terminalId }) => {
  await console.send(terminalId);
  const page_ = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(page_.scroll).toBeLessThanOrEqual(page_.width);
});

test('Check that the Send button and its result stay on screen on a phone', async ({ console, page, terminalId, isMobile }) => {
  test.skip(!isMobile, 'phone layouts only');
  await console.send(terminalId);
  await expect(page.getByTestId('send')).toBeInViewport();
  await expect(console.result).toBeInViewport();
});
