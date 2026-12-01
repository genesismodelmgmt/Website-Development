# Genesis Model App

A Genesis branded app for models. A model signs in on their phone and sees:

- **Bookings.** Options, confirmations, call times, locations, notes from their agent, and the fee for each job after commission.
- **Balance.** When the agency signs a job off, the model's fee after commission is credited at once and clears into their available balance within 24 hours.
- **Instant withdrawals.** Any amount up to the available balance, straight to their own UK bank account by Faster Payments, any day of the week.
- **The expenses card.** A Lloyds Bank Visa expenses card carrying the Genesis logo, loaded with £1,000 on issue, with a £50 weekly allowance. It can be added to Apple Wallet and frozen from the app, and it has a monthly statement with a running balance.
- **Live.** Balances, card payments, top-ups, the diary and documents update on screen the moment they change, with no refresh.
- **Documents.** Passport, right to work, UTR letter, signed contracts or receipts go straight to their agent, who marks each one checked or asks for more.

Earnings and instant payouts run through **Stripe** Connect. The expenses card is issued by **Lloyds Bank** (the issuer name is a setting, `CARD_ISSUER_NAME`).

Marketing images and screens from the test account are in [`model-app-marketing/`](model-app-marketing).

## Test account

```bash
npm install
npm run db:reset   # loads the demo data and the model test account
npm run dev        # then open http://localhost:5173/app
```

| Who | Sign in | Where |
| --- | --- | --- |
| Test model (Nadia Ellison) | `test.model@genesismodelmgmt.co.uk` / `Model-Test-2026` | `/app` |
| Genesis staff, for the model desk | `ops@genesismodelmgmt.co.uk` / `Portal-Demo-2026` | `/agency/models` |

The test account is set up relative to the day you seed it, so it always shows:

| | |
| --- | --- |
| Available balance | £4,040.00 (three paid jobs, £5,040 after commission, less one earlier £1,000 withdrawal) |
| Clearing | £1,440.00 from yesterday's job, available roughly 24 hours after sign-off |
| Awaiting sign-off | Today's Maison Verre fitting. Sign it off on the model desk to watch the 24 hour clock start |
| Upcoming | A confirmed campaign in three days, an option in nine, a show in seventeen |
| Expenses card | Lloyds Bank, issued 36 days ago: £1,000 + 5 weekly allowances of £50, less seven card payments of £167.60, so £1,082.40 |
| Bank account | Account ending 4821 (sandbox) |
| Documents | A checked passport and a UTR letter waiting with the agent |

Everything in it is invented. In sandbox mode no real money moves anywhere. The app does not label itself as test mode, so the screens can be used for marketing; the server refuses sandbox mode in production, so it can never be mistaken for live payments.

To test a bank that rejects a payment, add a bank account whose number ends `0002` (the same convention as Stripe's test mode). The withdrawal fails and the balance is left as it was.

## Design

The app follows the website's system: monochrome, Cormorant Garamond for
headings and figures, Inter for everything else, hairline borders. The
header carries the Genesis wordmark, the card face carries the full logo, and
the home screen icon is the G from the logo (all cut from the house logo in
`client/src/assets`).

## The user journey

1. **Sign in** at `/app`. Models are invited by their agent, so there is no public sign-up.
2. **Home** shows the available balance with a Withdraw button, anything clearing and when it lands, the card and its next top-up, the next three bookings and recent activity.
3. **Bookings**, upcoming and past. Each booking shows date, call time, location, notes from the agent and the fee breakdown: fee, commission, what the model receives, and whether that is unpaid, clearing or in the balance.
4. **Wallet**. Withdraw any amount or all of it. The first time, the model adds a UK bank account (name, sort code, account number). Withdrawals are sent at once, and every job payment and withdrawal is listed.
5. **Expenses card**. Shows the Lloyds Bank card with the Genesis logo, its balance and next top-up, **View statement**, **Add to Apple Wallet**, freeze and unfreeze, and every load, top-up and payment.
   **Statement** (`/app/card/statement`): month by month, with opening and closing balance, money in and out, and every line with its running balance. Save as PDF from the same screen.
6. **Documents**. Choose a file or take a photo, say what it is, add a note, send. The model sees each document's status and the agent's reply.
7. **Agency, model desk** (`/agency/models`). Staff sign jobs off, which starts the 24 hour clock, and open, check or query documents.

The app can be installed to an iPhone home screen (Share, then Add to Home Screen) and opens full screen under the Genesis icon.

## How the money works

Balances are never stored. Every pound is a row in `wallet_entries`, and every figure on screen is a sum of those rows, so any number can be traced back to what made it.

- **Job sign-off** posts a credit marked `clearing`, available at sign-off time plus `EARNINGS_CLEARING_HOURS` (24).
- **Settlement** releases cleared credits and posts any card top-ups that are due. It runs whenever a model opens the app and every hour on the server. Each automatic posting has an idempotency key with a unique index behind it, so running it again or twice at once never pays twice.
- **Withdrawals** reserve the money inside one database transaction before Stripe is asked to pay it, so two withdrawals sent at the same moment cannot both spend the same pound. If the payout fails, the reservation is released.
- **The card** gets an opening load once, then one top-up for every complete week since issue. A missed week (a server outage, say) is caught up on the next run rather than lost.
- **Bank details** go to Stripe. Genesis keeps the account holder's name and the last digits only.

All amounts are configurable: `CARD_OPENING_BALANCE_PENCE`, `CARD_WEEKLY_TOPUP_PENCE`, `EARNINGS_CLEARING_HOURS`.

## Real time

The app holds one live connection (Server-Sent Events, `/api/model/stream`).
Whenever something changes for that model (a job credit, a fee clearing, a
withdrawal, a card payment, a weekly top-up, a frozen card, a document
reviewed), the server tells the app and the screen on view reloads itself. A
settlement sweep runs every minute, so a fee that clears or a top-up that falls
due reaches an open app within a minute. Tested end to end in a browser: a
card payment showed on the open card screen in under 50 milliseconds.

Card payments arrive through `/api/admin/models/:modelId/card-payments`, which
in sandbox lets staff or a demo push a payment through; it declines on a
frozen card or an insufficient balance. In live mode this is replaced by the
issuer's signed authorisation webhook.

## Going live: what is still needed

The app, the ledger and the whole journey are built and tested. Real money needs these steps first:

1. **Stripe account set-up.** Enable **Connect** (custom accounts, so models never leave the Genesis app). Each model completes Stripe's identity check when they first set up payouts.
2. **The Lloyds Bank card programme.** The card needs a Lloyds commercial card (business expenses) programme in Genesis's name with a cardholder per model, plus a real-time feed of authorisations into the app and push provisioning for Apple Wallet. Lloyds' name and branding on the card and in any marketing need Lloyds' written approval first, and the card artwork must follow their brand rules (the app shows the name as text, not their logo).
3. **The live Stripe adapter.** `server/src/payments/provider.ts` lists the exact Stripe call behind each step. The live adapter deliberately refuses to run until it is written and tested against Stripe's test keys, so the app can never pretend money moved. Production refuses sandbox mode.
4. **Apple Wallet.** Adding a card to Apple Wallet from inside an app ("push provisioning") needs a native iOS app with Apple's in-app provisioning entitlement and push provisioning approval from the card issuer. In the web app the button records the step in test mode. Until the iOS app ships, a live card can be added to Apple Wallet by hand from its card details.
5. **Funding.** Model balances and card top-ups are paid from the Genesis Stripe balance, which must be funded ahead of each payout run.
6. **A decision for accounts and legal.** The £1,000 card load and £50 weekly allowance need to be classed: a payment to the model, an advance against future fees, or a business expense card. That choice changes the tax treatment and whether top-ups are recovered from earnings. The app treats the card as separate from earnings today. Changing that is one setting in the ledger, not a rebuild.
7. **Feeding bookings in.** `model_jobs` is filled by the seed today. In production it comes from the agency system (First Option or MediaSlide), the same open item as for the client portal.

## Where the code is

```
server/src/payments/provider.ts   Stripe adapter interface, the sandbox, and the Stripe API map
server/src/wallet.ts              Ledger, 24 hour clearing, withdrawals, card top-ups
server/src/routes/model.ts        Model API (/api/model) and agency model desk (/api/admin/models)
server/src/seedModel.ts           The test account
server/test/model.test.ts         Clearing, withdrawals, double-spend, top-ups, uploads, isolation
client/src/model/                 The app screens
client/src/pages/ModelDesk.tsx    Agency model desk
```
