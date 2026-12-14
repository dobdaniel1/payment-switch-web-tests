# payment-switch-web-tests

[![web-tests](https://github.com/dobdaniel1/payment-switch-web-tests/actions/workflows/ci.yml/badge.svg)](https://github.com/dobdaniel1/payment-switch-web-tests/actions/workflows/ci.yml)
![playwright](https://img.shields.io/badge/Playwright-1.65-2ead33)
![typescript](https://img.shields.io/badge/TypeScript-7-3178c6)

Web UI tests for the operator console of a card payment switch, in TypeScript with Playwright.

The system under test is the console built into [payment-switch-simulator](https://github.com/dobdaniel1/payment-switch-simulator): operator sign-in, a form to send purchases and refunds, host controls for failover, and a transactions table with reversal and settlement.

## What it checks

38 tests, run in up to five browsers and devices: Chromium, Firefox and WebKit on desktop, a Pixel 7 and an iPhone 15. 178 runs in all; keyboard tests skip phones, phone layout tests skip desktops, and visual tests use the Chromium engine only.

| Area | Tests | Examples |
|---|---|---|
| Sign-in | 5 | Check that an operator can sign in with the keyboard alone (type key, Tab, Enter) and see the console |
| Transactions | 14 | Check that Show older continues after the last row without repeating one when a sale arrives in between |
| Switch trouble, mocked | 4 | Check that a lost answer keeps the STAN, so the retry comes back as a duplicate and the card is charged once |
| Accessibility | 5 | Check that the console with transactions meets WCAG 2.1 AA in the dark theme |
| Layout | 2 | Check that the page never scrolls sideways and only the transactions table does |
| Host controls and settlement | 4 | Check that a purchase is reversed on a host that times out and then approved by the backup |
| Visual | 4 | Check that the console with transactions looks unchanged in the light theme |

Card data is checked on screen too: rows show only the BIN and last four digits, and error messages never repeat the card number.

## What the first run found

| Finding | Seen in | Fix in the switch console |
|---|---|---|
| On phones the whole page scrolled sideways (1003 px wide on a 412 px screen), and the table covered the Close batch and Reverse buttons | Pixel and iPhone layouts | Grid columns limited to the screen width, so only the table scrolls |
| The four host status menus had no accessible name, so a screen reader announced only "up" or "down" (axe: critical) | Accessibility, all browsers | Each menu is labelled with its host, for example "Issuer host A status" |
| An HTML error page from a proxy showed "Error: " and nothing else | Mocked 502 | The message falls back to the HTTP status |

## How the tests are built

- **Parallel by default.** Each test sends from its own terminal ID and finds its row by RRN, so tests never see each other's transactions.
- **Shared state runs alone.** Host status and the settlement batch belong to the whole switch, so those tests are tagged `@global` and run one at a time after the rest.
- **Failures are mocked at the network layer.** Timeouts, lost answers, proxy errors and revoked keys are produced with `page.route`, so each runs on demand without breaking the real switch.
- **The switch is the oracle.** Where the screen could look right while the data is wrong (double clicks, lost answers, reversals), the test also asks the switch's API what it holds.
- **Visual snapshots come from one place.** They run in the Linux Playwright image locally and in CI, with fixed mocked data, a fixed time zone and the random STAN masked.
- **Every failure keeps a trace, a video and a screenshot.**

## Run it

Start the switch from its repo, then run the tests from this one:

```bash
cd ../payment-switch-simulator && docker compose -p switchsim up -d --build --wait
cd ../payment-switch-web-tests
npm ci && npx playwright install
npm test              # all browsers and devices, in parallel, about 2.5 min
npm run test:global   # host controls and settlement, one at a time
npm run test:visual   # visual snapshots, in the Playwright Docker image
npm run report        # last HTML report
```

`SWITCH_URL` (default `http://localhost:8000`) and `SWITCH_OPERATOR_KEY` (default `local-operator-key`, set by the switch's docker-compose) point the tests elsewhere.

CI starts the switch from its main branch and runs all three passes in the Playwright image. Reports, traces and videos are kept as an artifact.

All card numbers are public test numbers.

## License

MIT
