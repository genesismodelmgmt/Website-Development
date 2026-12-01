import { clock, HOUR_MS, WEEK_MS } from './clock.js';
import { newId, type Db } from './db.js';
import { env } from './env.js';
import { notifyModel } from './events.js';
import { getProvider } from './payments/provider.js';

/**
 * The model wallet.
 *
 * Two balances, both summed from wallet_entries and never stored:
 *
 *   earnings  Credited when the agency signs a job off. The credit sits in
 *             "clearing" for EARNINGS_CLEARING_HOURS (24 by default) and then
 *             becomes available, at which point it can be withdrawn to the
 *             bank instantly.
 *   card      The Genesis card. Opens at CARD_OPENING_BALANCE_PENCE (1,000
 *             pounds) and gains CARD_WEEKLY_TOPUP_PENCE (50 pounds) every
 *             seven days from the day it was issued.
 *
 * settle() is what moves time forward: it posts any job credits and card
 * top-ups that are due and releases credits whose clearing window has passed.
 * It is safe to run at any moment and any number of times, because every
 * automatic posting carries an idempotency key with a unique index behind it.
 */

export interface ModelRow {
  id: string;
  user_id: string;
  display_name: string;
  board: string | null;
  agent_name: string;
  agent_email: string;
  provider_account_ref: string | null;
  created_at: string;
}

export interface CardRow {
  id: string;
  model_id: string;
  provider_card_ref: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  status: 'active' | 'frozen';
  opening_balance_pence: number;
  weekly_topup_pence: number;
  issued_at: string;
  apple_wallet_added_at: string | null;
}

export class WalletError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export function modelForUser(db: Db, userId: string): ModelRow | undefined {
  return db.prepare(`SELECT * FROM models WHERE user_id = ?`).get(userId) as ModelRow | undefined;
}

export function cardForModel(db: Db, modelId: string): CardRow | undefined {
  return db.prepare(`SELECT * FROM model_cards WHERE model_id = ?`).get(modelId) as CardRow | undefined;
}

const insertEntry = (db: Db) =>
  db.prepare(
    `INSERT OR IGNORE INTO wallet_entries
       (id, model_id, account, kind, amount_pence, status, description, related_id, available_at,
        provider_ref, idempotency_key, created_at)
     VALUES (@id, @model_id, @account, @kind, @amount_pence, @status, @description, @related_id, @available_at,
             @provider_ref, @idempotency_key, @created_at)`,
  );

const entryExists = (db: Db, key: string) =>
  Boolean(db.prepare(`SELECT 1 FROM wallet_entries WHERE idempotency_key = ?`).get(key));

// ---------------------------------------------------------------------------
// settle
// ---------------------------------------------------------------------------

export async function settle(db: Db, modelId: string): Promise<void> {
  const model = db.prepare(`SELECT * FROM models WHERE id = ?`).get(modelId) as ModelRow | undefined;
  if (!model) return;
  const provider = getProvider();
  const now = clock.now();
  let earningsChanged = 0;
  let cardChanged = 0;

  // 1. A completed job that has no credit yet gets one, clearing until
  //    completed_at + the clearing window.
  const uncredited = db
    .prepare(
      `SELECT j.* FROM model_jobs j
        WHERE j.model_id = ? AND j.status = 'completed' AND j.completed_at IS NOT NULL AND j.net_fee_pence > 0
          AND NOT EXISTS (SELECT 1 FROM wallet_entries w WHERE w.idempotency_key = 'job_credit:' || j.id)`,
    )
    .all(modelId) as Array<{
    id: string;
    reference: string;
    client_name: string;
    title: string;
    net_fee_pence: number;
    completed_at: string;
  }>;

  for (const job of uncredited) {
    const key = `job_credit:${job.id}`;
    const transfer = await provider.creditEarnings({
      accountRef: model.provider_account_ref ?? '',
      amountPence: job.net_fee_pence,
      idempotencyKey: key,
      description: `${job.reference} ${job.client_name}`,
    });
    const availableAt = new Date(new Date(job.completed_at).getTime() + env.earningsClearingHours * HOUR_MS);
    earningsChanged += insertEntry(db).run({
      id: newId(),
      model_id: modelId,
      account: 'earnings',
      kind: 'job_credit',
      amount_pence: job.net_fee_pence,
      status: 'clearing',
      description: `${job.client_name}, ${job.title}`,
      related_id: job.id,
      available_at: availableAt.toISOString(),
      provider_ref: transfer.transferRef,
      idempotency_key: key,
      created_at: job.completed_at,
    }).changes;
  }

  // 2. Release credits whose clearing window has passed.
  earningsChanged += db.prepare(
    `UPDATE wallet_entries SET status = 'settled'
      WHERE model_id = ? AND account = 'earnings' AND kind = 'job_credit' AND status = 'clearing'
        AND available_at <= ?`,
  ).run(modelId, now.toISOString()).changes;

  // 3. Card: opening balance once, then one top-up per complete week since issue.
  const card = cardForModel(db, modelId);
  if (card) {
    const postings: Array<{ key: string; kind: string; amount: number; description: string; at: string }> = [
      {
        key: `card_opening:${card.id}`,
        kind: 'card_opening',
        amount: card.opening_balance_pence,
        description: 'Opening balance',
        at: card.issued_at,
      },
    ];
    const issued = new Date(card.issued_at).getTime();
    const weeksDue = Math.floor((now.getTime() - issued) / WEEK_MS);
    for (let week = 1; week <= weeksDue; week += 1) {
      postings.push({
        key: `card_topup:${card.id}:${week}`,
        kind: 'card_topup',
        amount: card.weekly_topup_pence,
        description: `Weekly allowance, week ${week}`,
        at: new Date(issued + week * WEEK_MS).toISOString(),
      });
    }

    for (const posting of postings) {
      if (posting.amount <= 0 || entryExists(db, posting.key)) continue;
      const funding = await provider.fundCard({
        cardRef: card.provider_card_ref,
        amountPence: posting.amount,
        idempotencyKey: posting.key,
      });
      cardChanged += insertEntry(db).run({
        id: newId(),
        model_id: modelId,
        account: 'card',
        kind: posting.kind,
        amount_pence: posting.amount,
        status: 'settled',
        description: posting.description,
        related_id: card.id,
        available_at: posting.at,
        provider_ref: funding.fundingRef,
        idempotency_key: posting.key,
        created_at: posting.at,
      }).changes;
    }
  }

  if (earningsChanged > 0) notifyModel(modelId, 'wallet');
  if (cardChanged > 0) notifyModel(modelId, 'card');
}

/** Settles every model. Run on a timer so balances move even when nobody is looking. */
export async function settleAll(db: Db): Promise<void> {
  const ids = db.prepare(`SELECT id FROM models`).all() as Array<{ id: string }>;
  for (const { id } of ids) await settle(db, id);
}

// ---------------------------------------------------------------------------
// balances
// ---------------------------------------------------------------------------

export interface Balances {
  availablePence: number;
  clearingPence: number;
  nextClearingAt: string | null;
  cardPence: number;
  withdrawnThisMonthPence: number;
  earnedThisYearPence: number;
}

export function balances(db: Db, modelId: string): Balances {
  const sum = (sql: string, ...params: unknown[]) =>
    (db.prepare(sql).get(modelId, ...params) as { n: number | null }).n ?? 0;

  // Available = settled earnings, less any withdrawal still with the provider,
  // so the same pound can never be withdrawn twice.
  const available = sum(
    `SELECT SUM(amount_pence) AS n FROM wallet_entries
      WHERE model_id = ? AND account = 'earnings'
        AND (status = 'settled' OR (status = 'clearing' AND amount_pence < 0))`,
  );
  const clearing = sum(
    `SELECT SUM(amount_pence) AS n FROM wallet_entries
      WHERE model_id = ? AND account = 'earnings' AND status = 'clearing' AND amount_pence > 0`,
  );
  const next = db
    .prepare(
      `SELECT MIN(available_at) AS at FROM wallet_entries
        WHERE model_id = ? AND account = 'earnings' AND status = 'clearing' AND amount_pence > 0`,
    )
    .get(modelId) as { at: string | null };
  const card = sum(`SELECT SUM(amount_pence) AS n FROM wallet_entries WHERE model_id = ? AND account = 'card' AND status = 'settled'`);

  const now = clock.now();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString();

  const withdrawn = -sum(
    `SELECT SUM(amount_pence) AS n FROM wallet_entries
      WHERE model_id = ? AND kind = 'withdrawal' AND status != 'failed' AND created_at >= ?`,
    monthStart,
  );
  const earned = sum(
    `SELECT SUM(amount_pence) AS n FROM wallet_entries WHERE model_id = ? AND kind = 'job_credit' AND created_at >= ?`,
    yearStart,
  );

  return {
    availablePence: available,
    clearingPence: clearing,
    nextClearingAt: next.at,
    cardPence: card,
    withdrawnThisMonthPence: withdrawn,
    earnedThisYearPence: earned,
  };
}

// ---------------------------------------------------------------------------
// withdraw
// ---------------------------------------------------------------------------

export interface WithdrawalResult {
  id: string;
  status: 'paid' | 'failed';
  amountPence: number;
  failureReason: string | null;
  paidAt: string | null;
}

export async function withdraw(db: Db, model: ModelRow, amountPence: number): Promise<WithdrawalResult> {
  if (!Number.isInteger(amountPence) || amountPence < 100) {
    throw new WalletError('The smallest withdrawal is one pound.', 'amount_too_small');
  }

  const bank = db
    .prepare(`SELECT * FROM payout_accounts WHERE model_id = ? AND is_default = 1 ORDER BY created_at DESC LIMIT 1`)
    .get(model.id) as { id: string; provider_ref: string } | undefined;
  if (!bank) throw new WalletError('Add a bank account before withdrawing.', 'no_bank_account');

  const withdrawalId = newId();
  const entryId = newId();
  const now = clock.iso();

  // Reserve the money in one synchronous transaction. SQLite serialises
  // writers, so two simultaneous requests cannot both pass the balance check.
  db.transaction(() => {
    const { availablePence } = balances(db, model.id);
    if (amountPence > availablePence) {
      throw new WalletError('That is more than your available balance.', 'insufficient_funds');
    }
    db.prepare(
      `INSERT INTO withdrawals (id, model_id, payout_account_id, amount_pence, status, provider, requested_at)
       VALUES (?, ?, ?, ?, 'processing', ?, ?)`,
    ).run(withdrawalId, model.id, bank.id, amountPence, getProvider().name, now);
    insertEntry(db).run({
      id: entryId,
      model_id: model.id,
      account: 'earnings',
      kind: 'withdrawal',
      amount_pence: -amountPence,
      status: 'clearing',
      description: 'Instant withdrawal to bank',
      related_id: withdrawalId,
      available_at: null,
      provider_ref: null,
      idempotency_key: `withdrawal:${withdrawalId}`,
      created_at: now,
    });
  })();

  let outcome: Awaited<ReturnType<ReturnType<typeof getProvider>['instantPayout']>>;
  try {
    outcome = await getProvider().instantPayout({
      accountRef: model.provider_account_ref ?? '',
      bankRef: bank.provider_ref,
      amountPence,
      idempotencyKey: `withdrawal:${withdrawalId}`,
    });
  } catch (error) {
    outcome = { ok: false, reason: error instanceof Error ? error.message : 'The payment provider did not respond.' };
  }

  const finishedAt = clock.iso();
  if (outcome.ok) {
    db.transaction(() => {
      db.prepare(`UPDATE withdrawals SET status = 'paid', provider_ref = ?, paid_at = ? WHERE id = ?`).run(
        outcome.ok ? outcome.payoutRef : null,
        finishedAt,
        withdrawalId,
      );
      db.prepare(`UPDATE wallet_entries SET status = 'settled', provider_ref = ? WHERE id = ?`).run(
        outcome.ok ? outcome.payoutRef : null,
        entryId,
      );
    })();
    notifyModel(model.id, 'wallet');
    return { id: withdrawalId, status: 'paid', amountPence, failureReason: null, paidAt: finishedAt };
  }

  // A failed payout releases the reservation: the money is back in the balance.
  db.transaction(() => {
    db.prepare(`UPDATE withdrawals SET status = 'failed', failure_reason = ? WHERE id = ?`).run(
      outcome.ok ? null : outcome.reason,
      withdrawalId,
    );
    db.prepare(`UPDATE wallet_entries SET status = 'failed' WHERE id = ?`).run(entryId);
  })();
  notifyModel(model.id, 'wallet');
  return { id: withdrawalId, status: 'failed', amountPence, failureReason: outcome.reason, paidAt: null };
}

// ---------------------------------------------------------------------------
// card
// ---------------------------------------------------------------------------

/** Issues the Genesis card if the model does not have one yet. */
export async function ensureCard(db: Db, model: ModelRow, issuedAt = clock.iso()): Promise<CardRow> {
  const existing = cardForModel(db, model.id);
  if (existing) return existing;

  const issued = await getProvider().issueCard({ accountRef: model.provider_account_ref ?? '', name: model.display_name });
  const id = newId();
  db.prepare(
    `INSERT INTO model_cards (id, model_id, provider_card_ref, last4, exp_month, exp_year, status,
                              opening_balance_pence, weekly_topup_pence, issued_at)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
  ).run(
    id,
    model.id,
    issued.cardRef,
    issued.last4,
    issued.expMonth,
    issued.expYear,
    env.cardOpeningBalancePence,
    env.cardWeeklyTopupPence,
    issuedAt,
  );
  await settle(db, model.id);
  return cardForModel(db, model.id)!;
}

export function nextTopupAt(card: CardRow): string {
  const issued = new Date(card.issued_at).getTime();
  const weeks = Math.floor((clock.now().getTime() - issued) / WEEK_MS);
  return new Date(issued + (weeks + 1) * WEEK_MS).toISOString();
}

// ---------------------------------------------------------------------------
// card payments and statements
// ---------------------------------------------------------------------------

/**
 * A payment on the expenses card, as reported by the card issuer's
 * authorisation feed. Declined if the card is frozen or the balance does not
 * cover it; either way the app hears about it at once.
 */
export function recordCardPayment(
  db: Db,
  modelId: string,
  input: { amountPence: number; merchant: string; providerRef?: string; at?: string },
): { approved: boolean; reason: string | null; balancePence: number } {
  const card = cardForModel(db, modelId);
  if (!card) throw new WalletError('This model has no card.', 'no_card', 404);
  if (!Number.isInteger(input.amountPence) || input.amountPence <= 0) {
    throw new WalletError('A card payment needs a positive amount.', 'bad_amount');
  }

  const result = db.transaction(() => {
    const { cardPence } = balances(db, modelId);
    if (card.status === 'frozen') return { approved: false, reason: 'Card frozen', balancePence: cardPence };
    if (input.amountPence > cardPence) return { approved: false, reason: 'Insufficient balance', balancePence: cardPence };
    insertEntry(db).run({
      id: newId(),
      model_id: modelId,
      account: 'card',
      kind: 'card_spend',
      amount_pence: -input.amountPence,
      status: 'settled',
      description: input.merchant,
      related_id: card.id,
      available_at: null,
      provider_ref: input.providerRef ?? null,
      idempotency_key: input.providerRef ? `card_spend:${input.providerRef}` : null,
      created_at: input.at ?? clock.iso(),
    });
    return { approved: true, reason: null, balancePence: cardPence - input.amountPence };
  })();

  notifyModel(modelId, 'card');
  return result;
}

export interface StatementLine {
  id: string;
  kind: string;
  description: string;
  amountPence: number;
  balancePence: number;
  at: string;
}

export interface Statement {
  month: string; // YYYY-MM
  label: string;
  openingPence: number;
  moneyInPence: number;
  moneyOutPence: number;
  closingPence: number;
  lines: StatementLine[];
  months: Array<{ month: string; label: string }>;
}

const monthLabel = (month: string) =>
  new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A month of the expenses card, with a running balance on every line. */
export function cardStatement(db: Db, modelId: string, month?: string): Statement {
  const rows = db
    .prepare(
      `SELECT id, kind, description, amount_pence, created_at FROM wallet_entries
        WHERE model_id = ? AND account = 'card' AND status = 'settled' AND created_at <= ?
        ORDER BY created_at, id`,
    )
    .all(modelId, clock.iso()) as Array<{ id: string; kind: string; description: string; amount_pence: number; created_at: string }>;

  const months = [...new Set(rows.map((r) => r.created_at.slice(0, 7)))].sort().reverse();
  const current = clock.iso().slice(0, 7);
  if (!months.includes(current)) months.unshift(current);
  const chosen = month && /^\d{4}-\d{2}$/.test(month) ? month : current;

  let running = 0;
  let opening = 0;
  let moneyIn = 0;
  let moneyOut = 0;
  const lines: StatementLine[] = [];
  for (const row of rows) {
    const rowMonth = row.created_at.slice(0, 7);
    if (rowMonth < chosen) {
      running += row.amount_pence;
      opening = running;
      continue;
    }
    if (rowMonth > chosen) break;
    running += row.amount_pence;
    if (row.amount_pence > 0) moneyIn += row.amount_pence;
    else moneyOut += -row.amount_pence;
    lines.push({
      id: row.id,
      kind: row.kind,
      description: row.description,
      amountPence: row.amount_pence,
      balancePence: running,
      at: row.created_at,
    });
  }

  return {
    month: chosen,
    label: monthLabel(chosen),
    openingPence: opening,
    moneyInPence: moneyIn,
    moneyOutPence: moneyOut,
    closingPence: opening + moneyIn - moneyOut,
    lines: lines.reverse(),
    months: months.map((m) => ({ month: m, label: monthLabel(m) })),
  };
}
