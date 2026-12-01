const { chromium } = require('playwright');
const out = process.argv[2];
const base = 'http://localhost:4100';
const SAFE = `.gm-safe-top{padding-top:54px!important}.gm-safe-bottom{padding-bottom:30px!important}
  *{-webkit-tap-highlight-color:transparent} ::-webkit-scrollbar{display:none}`;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    locale: 'en-GB', timezoneId: 'Europe/London',
  });
  await ctx.addInitScript((css) => {
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    });
  }, SAFE);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const settle = async () => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); };
  const shot = async (name) => { await settle(); await p.screenshot({ path: `${out}/${name}.png` }); };

  await p.goto(base + '/app/sign-in');
  await p.getByPlaceholder('Email address').waitFor();
  await shot('01-sign-in');
  await p.fill('#email', 'test.model@genesismodelmgmt.co.uk');
  await p.fill('#password', 'Model-Test-2026');
  await p.click('button[type=submit]');
  await p.waitForURL(/\/app$/);
  await p.getByText('Available balance').waitFor();
  await p.getByText('Live', { exact: true }).first().waitFor();
  await shot('02-home');

  await p.goto(base + '/app/bookings');
  await p.getByText('Coastline Swim').waitFor();
  await shot('03-bookings');
  await p.click('text=Coastline Swim');
  await p.getByText('Your fee').waitFor();
  await shot('04-booking');

  await p.goto(base + '/app/wallet');
  await p.getByText('Available to withdraw').waitFor();
  await shot('05-wallet');
  await p.click('text=Withdraw to bank');
  await p.fill('#amount', '750.00');
  await p.locator('form').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 124));
  await shot('06-withdraw');
  await p.click('text=Send now');
  await p.getByText('On its way').waitFor();
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot('07-sent');

  await p.goto(base + '/app/card');
  await p.getByText('Add to Apple Wallet').waitFor();
  await p.getByText('Live', { exact: true }).first().waitFor();
  await shot('08-card');

  const now = new Date();
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  await p.goto(base + '/app/card/statement?month=' + prev);
  await p.getByText('Closing balance').waitFor();
  await p.getByText('Live', { exact: true }).first().waitFor();
  await shot('09-statement');

  await p.goto(base + '/app/documents');
  await p.getByText('Choose a file or take a photo').waitFor();
  await p.setInputFiles('#doc-file', { name: 'Share code letter.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% x\n%%EOF\n'.padEnd(184000, ' ')) });
  await p.click('role=radio[name="Right to work"]');
  await shot('10-documents');

  console.log('errors', JSON.stringify(errors));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
