# Genesis Model App

A Genesis branded app for models. A model signs in on their phone and sees:

- **Bookings.** Options, confirmations, call times, locations, notes from their agent, and the fee for each job after commission.
- **Balance.** When the agency signs a job off, the model's fee after commission is credited at once and clears into their available balance within 24 hours.
- **Instant withdrawals.** Any amount up to the available balance, straight to their own UK bank account by Faster Payments, any day of the week.
- **The Genesis card.** A Visa debit card loaded with £1,000 on issue and topped up with £50 every week, which can be added to Apple Wallet and frozen from the app.
- **Documents.** Passport, right to work, UTR letter, signed contracts or receipts go straight to their agent, who marks each one checked or asks for more.

The payment provider is **Stripe**: Connect holds each model's balance and makes the instant payouts, and Issuing provides the card.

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
| Available balance | £1,980.00 (three paid jobs, less one earlier £1,500 withdrawal) |
| Clearing | £1,440.00 from yesterday's job, available roughly 24 hours after sign-off |
| Awaiting sign-off | Today's Maison Verre fitting. Sign it off on the model desk to watch the 24 hour clock start |
| Upcoming | A confirmed campaign in three days, an option in nine, a show in seventeen |
| Card | Issued 36 days ago: £1,000 + 5 weekly top-ups of £50, less four card payments, so £1,166.65 |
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
5. **Card**. Shows the card, its balance and next top-up, **Add to Apple Wallet**, freeze and unfreeze, and every load, top-up and payment.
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

## Going live: what is still needed

The app, the ledger and the whole journey are built and tested. Real money needs these steps first:

1. **Stripe account set-up.** Enable **Connect** (custom accounts, so models never leave the Genesis app) and **Issuing** for the UK. Issuing requires Stripe's approval. Each model completes Stripe's identity check when they first set up payouts.
2. **The live Stripe adapter.** `server/src/payments/provider.ts` lists the exact Stripe call behind each step. The live adapter deliberately refuses to run until it is written and tested against Stripe's test keys, so the app can never pretend money moved. Production refuses sandbox mode.
3. **Apple Wallet.** Adding a card to Apple Wallet from inside an app ("push provisioning") needs a native iOS app with Apple's in-app provisioning entitlement and Stripe's push provisioning approval. In the web app the button records the step in test mode. Until the iOS app ships, a live card can be added to Apple Wallet by hand from its card details.
4. **Funding.** Model balances and card top-ups are paid from the Genesis Stripe balance, which must be funded ahead of each payout run.
5. **A decision for accounts and legal.** The £1,000 card load and £50 weekly top-up need to be classed: a payment to the model, an advance against future fees, or a business expense card. That choice changes the tax treatment and whether top-ups are recovered from earnings. The app treats the card as separate from earnings today. Changing that is one setting in the ledger, not a rebuild.
6. **Feeding bookings in.** `model_jobs` is filled by the seed today. In production it comes from the agency system (First Option or MediaSlide), the same open item as for the client portal.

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
