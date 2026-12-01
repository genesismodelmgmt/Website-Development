# Model app marketing images

All taken from the running app with the test account. The model, clients and
figures are fictional.

| File | What it is |
| --- | --- |
| `banner-1920x1080.png` | Wide banner: logo, headline, two phones (card and home). Saved at 3x, 5760 x 3240 |
| `social-1080x1350.png` | 4:5 post for Instagram or LinkedIn, on black. Saved at 3x, 3240 x 4050 |
| `phones/` | Each screen in an iPhone frame, transparent background, for decks and the website |
| `screens/` | The same screens without a frame, 1170 x 2532 (iPhone 15 and 15 Pro size) |

Screens: sign in, home, bookings, a booking, wallet, withdraw, withdrawal sent,
expenses card, card statement, documents.

## Regenerating

With the app running on port 4100 against freshly seeded data:

```bash
npm run db:reset
PORT=4100 npm run start          # or: cd server && PORT=4100 npx tsx src/index.ts
node scripts/marketing/capture.cjs <raw-dir>
cp client/src/assets/genesis-logo.png <raw-dir>/logo.png
node scripts/marketing/compose.cjs <raw-dir> <out-dir> node_modules
```

Both scripts need Playwright with Chromium.
