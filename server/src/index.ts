import { createApp } from './app.js';
import { getDb } from './db.js';
import { env } from './env.js';
import { settleAll } from './wallet.js';

getDb(); // open and migrate before accepting traffic

createApp().listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.info(`Genesis portal API listening on http://localhost:${env.port} (payments: ${env.paymentProvider})`);
});

// Balances also settle whenever a model opens the app. This sweep runs every
// minute, so a fee that clears or a weekly top-up reaches an open app (via the
// live stream) within a minute of falling due.
const sweep = () =>
  settleAll(getDb()).catch((error) => {
    // eslint-disable-next-line no-console
    console.error('[wallet] settlement sweep failed', error);
  });
void sweep();
setInterval(sweep, 60 * 1000).unref();
