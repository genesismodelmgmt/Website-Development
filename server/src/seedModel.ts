/**
 * The model app test account.
 *
 * Fictional throughout: the model, the clients, the jobs and every figure are
 * invented. Dates are relative to the day the seed runs, so the account always
 * shows a job clearing from yesterday, one awaiting sign-off today, and a card
 * that has already collected five weekly top-ups.
 *
 * Idempotent: running it again does nothing if the test model exists.
 */

import bcrypt from 'bcryptjs';
import { clock, DAY_MS, HOUR_MS } from './clock.js';
import { newId, type Db } from './db.js';
import { env } from './env.js';
import { getProvider } from './payments/provider.js';
import { ensureCard, settle, type ModelRow } from './wallet.js';

export const TEST_MODEL_EMAIL = 'test.model@genesismodelmgmt.co.uk';
export const TEST_MODEL_PASSWORD = 'Model-Test-2026';

const day = (offset: number) => new Date(clock.now().getTime() + offset * DAY_MS).toISOString().slice(0, 10);
const at = (offsetMs: number) => new Date(clock.now().getTime() + offsetMs).toISOString();

export async function seedTestModel(db: Db): Promise<boolean> {
  if (db.prepare(`SELECT 1 FROM users WHERE email = ?`).get(TEST_MODEL_EMAIL)) return false;

  const provider = getProvider();
  const userId = newId();
  const modelId = newId();
  const created = at(-400 * DAY_MS);

  db.prepare(
    `INSERT INTO users (id, email, full_name, password_hash, client_id, link_status, role, email_verified_at, created_at)
     VALUES (?, ?, ?, ?, NULL, 'unlinked', 'model', ?, ?)`,
  ).run(userId, TEST_MODEL_EMAIL, 'Nadia Ellison', bcrypt.hashSync(TEST_MODEL_PASSWORD, 12), created, created);

  const account = await provider.createModelAccount({ modelId, email: TEST_MODEL_EMAIL, name: 'Nadia Ellison' });
  db.prepare(
    `INSERT INTO models (id, user_id, display_name, board, agent_name, agent_email, provider_account_ref, created_at)
     VALUES (?, ?, 'Nadia Ellison', 'women', 'Sophie Marlow', 'bookings@genesismodelmgmt.co.uk', ?, ?)`,
  ).run(modelId, userId, account.accountRef, created);

  const insertJob = db.prepare(
    `INSERT INTO model_jobs (id, model_id, reference, client_name, title, job_type, status, start_date, end_date,
                             call_time, location, gross_fee_pence, commission_bps, net_fee_pence, notes, completed_at, created_at)
     VALUES (@id, @model_id, @reference, @client_name, @title, @job_type, @status, @start_date, @end_date,
             @call_time, @location, @gross, 2000, @net, @notes, @completed_at, @created_at)`,
  );

  const jobs = [
    { ref: 'GEN-M-0412', client: 'Aurelia Beauty', title: 'Autumn skincare campaign', type: 'campaign', status: 'completed', start: -40, end: -39, call: '08:00', loc: 'Studio 4, Hackney Wick', gross: 360_000, notes: null, done: -38 * DAY_MS },
    { ref: 'GEN-M-0427', client: 'Northbank Studios', title: 'Spring ecommerce, two days', type: 'ecommerce', status: 'completed', start: -26, end: -25, call: '09:00', loc: 'Northbank Studios, Bermondsey', gross: 225_000, notes: null, done: -24 * DAY_MS },
    { ref: 'GEN-M-0433', client: 'Field Notes Magazine', title: 'Winter editorial', type: 'editorial', status: 'completed', start: -12, end: null, call: '10:30', loc: 'On location, Margate', gross: 45_000, notes: null, done: -11 * DAY_MS },
    { ref: 'GEN-M-0441', client: 'Halden & Rowe', title: 'Resort lookbook', type: 'ecommerce', status: 'completed', start: -1, end: null, call: '08:30', loc: 'Pell Studios, Clerkenwell', gross: 180_000, notes: null, done: -6 * HOUR_MS },
    { ref: 'GEN-M-0445', client: 'Maison Verre', title: 'Fitting for spring show', type: 'fitting', status: 'confirmed', start: 0, end: null, call: '14:00', loc: 'Maison Verre showroom, Mayfair', gross: 30_000, notes: 'Bring nude underwear and heels. Hair clean and dry.', done: null },
    { ref: 'GEN-M-0448', client: 'Coastline Swim', title: 'Summer swim campaign', type: 'campaign', status: 'confirmed', start: 3, end: 4, call: '07:00', loc: 'Camber Sands, East Sussex', gross: 320_000, notes: 'Car collects from home at 05:15. Usage: 12 months, UK and EU, digital and print.', done: null },
    { ref: 'GEN-M-0452', client: 'Arden Knitwear', title: 'Knitwear catalogue', type: 'ecommerce', status: 'option', start: 9, end: null, call: null, loc: 'Shoreditch', gross: 110_000, notes: 'First option. We will confirm by end of week.', done: null },
    { ref: 'GEN-M-0455', client: 'Maison Verre', title: 'Spring show', type: 'show', status: 'confirmed', start: 17, end: null, call: '11:00', loc: 'The Old Sessions House, Clerkenwell', gross: 90_000, notes: null, done: null },
    { ref: 'GEN-M-0438', client: 'Loom & Lantern', title: 'Homeware shoot', type: 'campaign', status: 'cancelled', start: -8, end: null, call: null, loc: 'Peckham', gross: 0, notes: 'Cancelled by the client. Cancellation fee not applicable.', done: null },
  ];

  for (const job of jobs) {
    insertJob.run({
      id: newId(),
      model_id: modelId,
      reference: job.ref,
      client_name: job.client,
      title: job.title,
      job_type: job.type,
      status: job.status,
      start_date: day(job.start),
      end_date: job.end === null ? null : day(job.end),
      call_time: job.call,
      location: job.loc,
      gross: job.gross,
      net: Math.round(job.gross * 0.8),
      notes: job.notes,
      completed_at: job.done === null ? null : at(job.done),
      created_at: at((job.start - 20) * DAY_MS),
    });
  }

  // Credits the completed jobs. The one finished six hours ago stays clearing.
  await settle(db, modelId);

  // Bank account and one earlier withdrawal.
  const bank = await provider.addBankAccount({
    accountRef: account.accountRef,
    accountHolder: 'Nadia Ellison',
    sortCode: '040016',
    accountNumber: '31924821',
  });
  const bankId = newId();
  db.prepare(
    `INSERT INTO payout_accounts (id, model_id, account_holder, sort_code_last2, account_last4, bank_name, provider_ref, is_default, created_at)
     VALUES (?, ?, 'Nadia Ellison', '16', '4821', ?, ?, 1, ?)`,
  ).run(bankId, modelId, bank.bankName, bank.bankRef, at(-60 * DAY_MS));

  const withdrawalId = newId();
  const withdrawnAt = at(-20 * DAY_MS);
  db.prepare(
    `INSERT INTO withdrawals (id, model_id, payout_account_id, amount_pence, status, provider, provider_ref, requested_at, paid_at)
     VALUES (?, ?, ?, 100000, 'paid', ?, 'po_test_seed', ?, ?)`,
  ).run(withdrawalId, modelId, bankId, provider.name, withdrawnAt, withdrawnAt);
  db.prepare(
    `INSERT INTO wallet_entries (id, model_id, account, kind, amount_pence, status, description, related_id, provider_ref, idempotency_key, created_at)
     VALUES (?, ?, 'earnings', 'withdrawal', -100000, 'settled', 'Instant withdrawal to bank', ?, 'po_test_seed', ?, ?)`,
  ).run(newId(), modelId, withdrawalId, `withdrawal:${withdrawalId}`, withdrawnAt);

  // The card, issued 36 days ago: opening balance plus five weekly top-ups.
  const model = db.prepare(`SELECT * FROM models WHERE id = ?`).get(modelId) as ModelRow;
  const card = await ensureCard(db, model, at(-36 * DAY_MS));

  const spends = [
    { amount: 3860, text: 'Rail ticket, London Bridge to Margate', when: -12 * DAY_MS },
    { amount: 3300, text: 'Train, London to Brighton return', when: -10 * DAY_MS },
    { amount: 2210, text: 'Pharmacy, Soho', when: -9 * DAY_MS },
    { amount: 3250, text: 'Taxi, Mayfair', when: -4 * DAY_MS },
    { amount: 1875, text: 'Lunch on set, Clerkenwell', when: -1 * DAY_MS - 3 * HOUR_MS },
    { amount: 1420, text: 'Taxi, Clerkenwell', when: -1 * DAY_MS },
    { amount: 845, text: 'Coffee, Clerkenwell', when: -1 * DAY_MS + HOUR_MS },
  ];
  for (const spend of spends) {
    db.prepare(
      `INSERT INTO wallet_entries (id, model_id, account, kind, amount_pence, status, description, related_id, provider_ref, created_at)
       VALUES (?, ?, 'card', 'card_spend', ?, 'settled', ?, ?, 'iauth_test_seed', ?)`,
    ).run(newId(), modelId, -spend.amount, spend.text, card.id, at(spend.when));
  }

  // Two documents already with the agent. Tiny valid PDFs, so they open.
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { createHash } = await import('node:crypto');
  const { resolveDatabasePath } = await import('./db.js');
  const pdf = (title: string) =>
    Buffer.from(
      `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 60>>stream\nBT /F1 18 Tf 72 760 Td (${title}, test document) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`,
    );
  for (const doc of [
    { category: 'identity', title: 'Passport', file: 'passport.pdf', status: 'reviewed', note: 'Checked against the original. Thank you.', when: -90 },
    { category: 'tax', title: 'UTR letter from HMRC', file: 'utr-letter.pdf', status: 'received', note: null, when: -2 },
  ]) {
    const id = newId();
    const key = join(modelId, id);
    const path = join(resolveDatabasePath(env.uploadDir), key);
    const body = pdf(doc.title);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body, { mode: 0o600 });
    db.prepare(
      `INSERT INTO model_documents (id, model_id, category, title, original_name, mime_type, size_bytes, sha256, storage_key,
                                    message, status, agent_note, uploaded_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, 'application/pdf', ?, ?, ?, NULL, ?, ?, ?, ?)`,
    ).run(
      id,
      modelId,
      doc.category,
      doc.title,
      doc.file,
      body.length,
      createHash('sha256').update(body).digest('hex'),
      key,
      doc.status,
      doc.note,
      at(doc.when * DAY_MS),
      doc.status === 'reviewed' ? at((doc.when + 1) * DAY_MS) : null,
    );
  }

  return true;
}
