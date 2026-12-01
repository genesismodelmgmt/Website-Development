import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { requireAgencyAdmin, requireAuth } from '../auth.js';
import { clock } from '../clock.js';
import { getDb, newId, nowIso, recordAudit, resolveDatabasePath } from '../db.js';
import { env } from '../env.js';
import { notifyModel, onModelEvent } from '../events.js';
import { getProvider } from '../payments/provider.js';
import {
  balances,
  cardForModel,
  cardStatement,
  recordCardPayment,
  ensureCard,
  modelForUser,
  nextTopupAt,
  settle,
  WalletError,
  withdraw,
  type ModelRow,
} from '../wallet.js';

/**
 * The model app API.
 *
 * Same rule as the client portal: the model is resolved from the session, and
 * no route takes a model id from the request. A job or document id belonging to
 * another model returns 404.
 */
export const modelRouter = Router();

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      model?: ModelRow;
    }
  }
}

async function requireModel(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'model') {
    res.status(403).json({ error: 'This area is for Genesis models.', code: 'not_model' });
    return;
  }
  const model = modelForUser(getDb(), req.user.id);
  if (!model) {
    res.status(403).json({ error: 'Your profile has not been set up yet. Your agent will be in touch.', code: 'no_profile' });
    return;
  }
  req.model = model;
  try {
    // Bring balances up to date before anything is read.
    await settle(getDb(), model.id);
    next();
  } catch (error) {
    next(error);
  }
}

modelRouter.use(requireAuth, requireModel);

// --- live updates -------------------------------------------------------------

/**
 * Server-Sent Events. The app keeps this open and reloads whatever is on
 * screen when its model's balance, card, diary or documents change.
 */
modelRouter.get('/stream', (req, res) => {
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no',
  });
  res.write(`retry: 3000\nevent: ready\ndata: {}\n\n`);

  const off = onModelEvent(req.model!.id, (kind) => {
    res.write(`event: update\ndata: ${JSON.stringify({ kind, at: clock.iso() })}\n\n`);
  });
  const heartbeat = setInterval(() => res.write(`: keep-alive\n\n`), 25_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    off();
  });
});

// --- shapes -----------------------------------------------------------------

interface JobRow {
  id: string;
  reference: string;
  client_name: string;
  title: string;
  job_type: string;
  status: string;
  start_date: string;
  end_date: string | null;
  call_time: string | null;
  location: string | null;
  gross_fee_pence: number;
  commission_bps: number;
  net_fee_pence: number;
  notes: string | null;
  completed_at: string | null;
}

function mapJob(row: JobRow) {
  const db = getDb();
  const credit = db
    .prepare(`SELECT status, available_at FROM wallet_entries WHERE idempotency_key = ?`)
    .get(`job_credit:${row.id}`) as { status: string; available_at: string } | undefined;

  return {
    id: row.id,
    reference: row.reference,
    clientName: row.client_name,
    title: row.title,
    jobType: row.job_type,
    status: row.status,
    startDate: row.start_date,
    endDate: row.end_date,
    callTime: row.call_time,
    location: row.location,
    grossFeePence: row.gross_fee_pence,
    commissionPercent: row.commission_bps / 100,
    netFeePence: row.net_fee_pence,
    notes: row.notes,
    completedAt: row.completed_at,
    // unpaid: not signed off yet | clearing: credited, lands at availableAt | paid: in the balance
    payment: credit ? (credit.status === 'settled' ? 'paid' : 'clearing') : row.status === 'completed' ? 'clearing' : 'unpaid',
    availableAt: credit?.available_at ?? null,
  };
}

function mapEntry(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    account: row.account as string,
    kind: row.kind as string,
    amountPence: row.amount_pence as number,
    status: row.status as string,
    description: row.description as string,
    availableAt: (row.available_at as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

function mapCard(card: NonNullable<ReturnType<typeof cardForModel>>) {
  return {
    id: card.id,
    last4: card.last4,
    expMonth: card.exp_month,
    expYear: card.exp_year,
    status: card.status,
    openingBalancePence: card.opening_balance_pence,
    weeklyTopupPence: card.weekly_topup_pence,
    issuedAt: card.issued_at,
    nextTopupAt: nextTopupAt(card),
    appleWalletAddedAt: card.apple_wallet_added_at,
    issuer: env.cardIssuerName,
  };
}

function bankAccount(modelId: string) {
  const row = getDb()
    .prepare(`SELECT * FROM payout_accounts WHERE model_id = ? AND is_default = 1 ORDER BY created_at DESC LIMIT 1`)
    .get(modelId) as
    | { id: string; account_holder: string; sort_code_last2: string; account_last4: string; bank_name: string | null }
    | undefined;
  return row
    ? {
        id: row.id,
        accountHolder: row.account_holder,
        sortCodeMasked: `**-**-${row.sort_code_last2}`,
        accountMasked: `****${row.account_last4}`,
        bankName: row.bank_name,
      }
    : null;
}

const provider = () => ({ name: 'Stripe', mode: getProvider().live ? 'live' : 'test' });

// --- overview -----------------------------------------------------------------

modelRouter.get('/overview', (req, res) => {
  const db = getDb();
  const model = req.model!;
  const today = clock.iso().slice(0, 10);

  const upcoming = db
    .prepare(
      `SELECT * FROM model_jobs WHERE model_id = ? AND status IN ('option','confirmed') AND COALESCE(end_date, start_date) >= ?
        ORDER BY start_date LIMIT 3`,
    )
    .all(model.id, today) as JobRow[];

  const activity = db
    .prepare(`SELECT * FROM wallet_entries WHERE model_id = ? AND status != 'failed' ORDER BY created_at DESC LIMIT 5`)
    .all(model.id) as Array<Record<string, unknown>>;

  const card = cardForModel(db, model.id);
  const documents = db
    .prepare(`SELECT status, COUNT(*) AS n FROM model_documents WHERE model_id = ? GROUP BY status`)
    .all(model.id) as Array<{ status: string; n: number }>;

  res.json({
    model: {
      displayName: model.display_name,
      board: model.board,
      agentName: model.agent_name,
      agentEmail: model.agent_email,
    },
    balances: balances(db, model.id),
    upcomingJobs: upcoming.map(mapJob),
    recentActivity: activity.map(mapEntry),
    card: card ? mapCard(card) : null,
    documents: Object.fromEntries(documents.map((d) => [d.status, d.n])),
    provider: provider(),
    clearingHours: env.earningsClearingHours,
  });
});

// --- bookings -----------------------------------------------------------------

modelRouter.get('/jobs', (req, res) => {
  const scope = z.enum(['upcoming', 'past']).catch('upcoming').parse(req.query.scope);
  const today = clock.iso().slice(0, 10);
  const sql =
    scope === 'upcoming'
      ? `SELECT * FROM model_jobs WHERE model_id = ? AND status IN ('option','confirmed') AND COALESCE(end_date, start_date) >= ?
          ORDER BY start_date`
      : `SELECT * FROM model_jobs WHERE model_id = ?
            AND (status IN ('completed','cancelled') OR COALESCE(end_date, start_date) < ?)
          ORDER BY start_date DESC`;
  const rows = getDb().prepare(sql).all(req.model!.id, today) as JobRow[];
  res.json({ jobs: rows.map(mapJob) });
});

modelRouter.get('/jobs/:id', (req, res) => {
  const row = getDb()
    .prepare(`SELECT * FROM model_jobs WHERE id = ? AND model_id = ?`)
    .get(req.params.id, req.model!.id) as JobRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  res.json({ job: mapJob(row) });
});

// --- wallet -------------------------------------------------------------------

modelRouter.get('/wallet', (req, res) => {
  const db = getDb();
  const model = req.model!;
  const entries = db
    .prepare(`SELECT * FROM wallet_entries WHERE model_id = ? AND account = 'earnings' ORDER BY created_at DESC LIMIT 50`)
    .all(model.id) as Array<Record<string, unknown>>;

  res.json({
    balances: balances(db, model.id),
    entries: entries.map(mapEntry),
    bankAccount: bankAccount(model.id),
    provider: provider(),
    clearingHours: env.earningsClearingHours,
  });
});

const bankSchema = z.object({
  accountHolder: z.string().trim().min(2, 'Enter the name on the account.').max(120),
  sortCode: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, 'A sort code is six digits.')),
  accountNumber: z
    .string()
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{8}$/, 'A UK account number is eight digits.')),
});

modelRouter.post('/bank-account', async (req, res) => {
  const parsed = bankSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the bank details.' });
    return;
  }
  const db = getDb();
  const model = req.model!;
  const { accountHolder, sortCode, accountNumber } = parsed.data;

  // The full details go to the provider and are not kept here.
  const bank = await getProvider().addBankAccount({
    accountRef: model.provider_account_ref ?? '',
    accountHolder,
    sortCode,
    accountNumber,
  });

  db.transaction(() => {
    db.prepare(`UPDATE payout_accounts SET is_default = 0 WHERE model_id = ?`).run(model.id);
    db.prepare(
      `INSERT INTO payout_accounts (id, model_id, account_holder, sort_code_last2, account_last4, bank_name, provider_ref, is_default, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    ).run(newId(), model.id, accountHolder, sortCode.slice(-2), accountNumber.slice(-4), bank.bankName, bank.bankRef, nowIso());
  })();

  recordAudit(db, { actorUserId: req.user!.id, actorEmail: req.user!.email, action: 'model.bank_account.set', ip: req.ip });
  res.json({ bankAccount: bankAccount(model.id) });
});

modelRouter.post('/withdrawals', async (req, res) => {
  const parsed = z.object({ amountPence: z.number().int() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter an amount to withdraw.' });
    return;
  }
  const db = getDb();
  try {
    const result = await withdraw(db, req.model!, parsed.data.amountPence);
    recordAudit(db, {
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: `model.withdrawal.${result.status}`,
      subjectType: 'withdrawal',
      subjectId: result.id,
      detail: String(result.amountPence),
      ip: req.ip,
    });
    res.status(result.status === 'paid' ? 201 : 502).json({
      withdrawal: result,
      balances: balances(db, req.model!.id),
      ...(result.status === 'failed' ? { error: `${result.failureReason} Your balance has not changed.` } : {}),
    });
  } catch (error) {
    if (error instanceof WalletError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    throw error;
  }
});

// --- card -----------------------------------------------------------------------

modelRouter.get('/card', async (req, res) => {
  const db = getDb();
  const model = req.model!;
  const card = cardForModel(db, model.id);
  const entries = db
    .prepare(`SELECT * FROM wallet_entries WHERE model_id = ? AND account = 'card' AND status != 'failed' ORDER BY created_at DESC LIMIT 50`)
    .all(model.id) as Array<Record<string, unknown>>;

  res.json({
    card: card ? mapCard(card) : null,
    balancePence: balances(db, model.id).cardPence,
    entries: entries.map(mapEntry),
    issuer: env.cardIssuerName,
    provider: provider(),
  });
});

modelRouter.get('/card/statement', (req, res) => {
  const db = getDb();
  const model = req.model!;
  if (!cardForModel(db, model.id)) {
    res.status(404).json({ error: 'No card yet.' });
    return;
  }
  const month = typeof req.query.month === 'string' ? req.query.month : undefined;
  res.json({
    statement: cardStatement(db, model.id, month),
    issuer: env.cardIssuerName,
    holder: model.display_name,
  });
});

modelRouter.post('/card/issue', async (req, res) => {
  const card = await ensureCard(getDb(), req.model!);
  recordAudit(getDb(), { actorUserId: req.user!.id, action: 'model.card.issued', subjectType: 'card', subjectId: card.id, ip: req.ip });
  res.status(201).json({ card: mapCard(card) });
});

modelRouter.post('/card/freeze', async (req, res) => {
  const parsed = z.object({ frozen: z.boolean() }).safeParse(req.body);
  const db = getDb();
  const card = cardForModel(db, req.model!.id);
  if (!parsed.success || !card) {
    res.status(400).json({ error: 'No card to update.' });
    return;
  }
  await getProvider().setCardFrozen({ cardRef: card.provider_card_ref, frozen: parsed.data.frozen });
  db.prepare(`UPDATE model_cards SET status = ? WHERE id = ?`).run(parsed.data.frozen ? 'frozen' : 'active', card.id);
  notifyModel(req.model!.id, 'card');
  recordAudit(db, { actorUserId: req.user!.id, action: parsed.data.frozen ? 'model.card.frozen' : 'model.card.unfrozen', ip: req.ip });
  res.json({ card: mapCard(cardForModel(db, req.model!.id)!) });
});

modelRouter.post('/card/apple-wallet', async (req, res) => {
  const db = getDb();
  const card = cardForModel(db, req.model!.id);
  if (!card) {
    res.status(400).json({ error: 'No card to add.' });
    return;
  }
  const result = await getProvider().provisionAppleWallet({ cardRef: card.provider_card_ref });
  db.prepare(`UPDATE model_cards SET apple_wallet_added_at = COALESCE(apple_wallet_added_at, ?) WHERE id = ?`).run(
    clock.iso(),
    card.id,
  );
  recordAudit(db, { actorUserId: req.user!.id, action: 'model.card.apple_wallet', detail: result.provisioningRef, ip: req.ip });
  res.json({ card: mapCard(cardForModel(db, req.model!.id)!), live: getProvider().live });
});

// --- documents --------------------------------------------------------------------

export const DOCUMENT_CATEGORIES = ['identity', 'right_to_work', 'tax', 'contract', 'invoice', 'polaroids', 'other'] as const;

/** The file's first bytes must agree with what it claims to be. */
function sniffMime(buffer: Buffer): string | null {
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP')
    return 'image/webp';
  if (buffer.subarray(4, 8).toString('latin1') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('latin1');
    if (['heic', 'heix', 'mif1', 'msf1', 'hevc'].includes(brand)) return 'image/heic';
  }
  return null;
}

const uploadRoot = () => resolveDatabasePath(env.uploadDir);

function mapDocument(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    category: row.category as string,
    title: row.title as string,
    originalName: row.original_name as string,
    mimeType: row.mime_type as string,
    sizeBytes: row.size_bytes as number,
    message: (row.message as string | null) ?? null,
    status: row.status as string,
    agentNote: (row.agent_note as string | null) ?? null,
    uploadedAt: row.uploaded_at as string,
    reviewedAt: (row.reviewed_at as string | null) ?? null,
  };
}

modelRouter.get('/documents', (req, res) => {
  const rows = getDb()
    .prepare(`SELECT * FROM model_documents WHERE model_id = ? ORDER BY uploaded_at DESC`)
    .all(req.model!.id) as Array<Record<string, unknown>>;
  res.json({
    documents: rows.map(mapDocument),
    agent: { name: req.model!.agent_name, email: req.model!.agent_email },
    maxUploadMb: env.maxUploadMb,
  });
});

const decodeHeader = (value: string | string[] | undefined) => {
  if (typeof value !== 'string') return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
};

modelRouter.post(
  '/documents',
  express.raw({ type: () => true, limit: `${env.maxUploadMb}mb` }),
  (req, res) => {
    const meta = z
      .object({
        category: z.enum(DOCUMENT_CATEGORIES),
        title: z.string().trim().min(1, 'Give the document a name.').max(120),
        fileName: z.string().trim().min(1).max(200),
        message: z.string().trim().max(1000).optional(),
      })
      .safeParse({
        category: decodeHeader(req.headers['x-document-category']),
        title: decodeHeader(req.headers['x-document-title']),
        fileName: decodeHeader(req.headers['x-file-name']),
        message: decodeHeader(req.headers['x-document-message']) || undefined,
      });

    if (!meta.success) {
      res.status(400).json({ error: meta.error.issues[0]?.message ?? 'Check the document details.' });
      return;
    }

    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      res.status(400).json({ error: 'Choose a file to upload.' });
      return;
    }

    const mime = sniffMime(body);
    if (!mime) {
      res.status(415).json({ error: 'Upload a PDF or a photo (JPEG, PNG, HEIC or WebP).' });
      return;
    }

    const db = getDb();
    const model = req.model!;
    const id = newId();
    const storageKey = join(model.id, id);
    const path = join(uploadRoot(), storageKey);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body, { mode: 0o600 });

    db.prepare(
      `INSERT INTO model_documents (id, model_id, category, title, original_name, mime_type, size_bytes, sha256,
                                    storage_key, message, status, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?)`,
    ).run(
      id,
      model.id,
      meta.data.category,
      meta.data.title,
      meta.data.fileName,
      mime,
      body.length,
      createHash('sha256').update(body).digest('hex'),
      storageKey,
      meta.data.message ?? null,
      clock.iso(),
    );

    recordAudit(db, {
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'model.document.uploaded',
      subjectType: 'model_document',
      subjectId: id,
      detail: meta.data.category,
      ip: req.ip,
    });

    const row = db.prepare(`SELECT * FROM model_documents WHERE id = ?`).get(id) as Record<string, unknown>;
    notifyModel(model.id, 'documents');
    res.status(201).json({ document: mapDocument(row) });
  },
);

function sendDocument(res: Response, row: { storage_key: string; mime_type: string; original_name: string } | undefined) {
  if (!row) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  res.setHeader('content-type', row.mime_type);
  res.setHeader('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.original_name)}`);
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('cache-control', 'private, no-store');
  createReadStream(join(uploadRoot(), row.storage_key)).on('error', () => res.end()).pipe(res);
}

modelRouter.get('/documents/:id/file', (req, res) => {
  const row = getDb()
    .prepare(`SELECT storage_key, mime_type, original_name FROM model_documents WHERE id = ? AND model_id = ?`)
    .get(req.params.id, req.model!.id) as { storage_key: string; mime_type: string; original_name: string } | undefined;
  sendDocument(res, row);
});

// =============================================================================
// Agency side: sign jobs off (which starts the 24 hour clock) and read what
// models have sent in.
// =============================================================================

export const agencyModelRouter = Router();
agencyModelRouter.use(requireAuth, requireAgencyAdmin);

agencyModelRouter.get('/', (_req, res) => {
  const db = getDb();
  const today = clock.iso().slice(0, 10);

  const awaiting = db
    .prepare(
      `SELECT j.*, m.display_name FROM model_jobs j JOIN models m ON m.id = j.model_id
        WHERE j.status = 'confirmed' AND j.start_date <= ? ORDER BY j.start_date`,
    )
    .all(today) as Array<JobRow & { display_name: string }>;

  const documents = db
    .prepare(
      `SELECT d.*, m.display_name FROM model_documents d JOIN models m ON m.id = d.model_id
        ORDER BY CASE d.status WHEN 'received' THEN 0 ELSE 1 END, d.uploaded_at DESC LIMIT 100`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    awaitingSignOff: awaiting.map((row) => ({ ...mapJob(row), modelName: row.display_name })),
    documents: documents.map((row) => ({ ...mapDocument(row), modelName: row.display_name as string })),
    clearingHours: env.earningsClearingHours,
  });
});

agencyModelRouter.post('/jobs/:id/complete', async (req, res) => {
  const db = getDb();
  const job = db.prepare(`SELECT * FROM model_jobs WHERE id = ?`).get(req.params.id) as (JobRow & { model_id: string }) | undefined;
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  if (job.status !== 'confirmed') {
    res.status(409).json({ error: `This job is ${job.status}, so it cannot be signed off.` });
    return;
  }
  db.prepare(`UPDATE model_jobs SET status = 'completed', completed_at = ? WHERE id = ?`).run(clock.iso(), job.id);
  await settle(db, job.model_id);
  notifyModel(job.model_id, 'jobs');
  recordAudit(db, { actorUserId: req.user!.id, actorEmail: req.user!.email, action: 'model.job.completed', subjectType: 'model_job', subjectId: job.id, ip: req.ip });

  const row = db.prepare(`SELECT * FROM model_jobs WHERE id = ?`).get(job.id) as JobRow;
  res.json({ job: mapJob(row) });
});

agencyModelRouter.get('/documents/:id/file', (req, res) => {
  const row = getDb()
    .prepare(`SELECT storage_key, mime_type, original_name FROM model_documents WHERE id = ?`)
    .get(req.params.id) as { storage_key: string; mime_type: string; original_name: string } | undefined;
  sendDocument(res, row);
});

agencyModelRouter.post('/documents/:id/review', (req, res) => {
  const parsed = z
    .object({ status: z.enum(['reviewed', 'needs_attention']), note: z.string().trim().max(1000).optional() })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Choose reviewed or needs attention.' });
    return;
  }
  const db = getDb();
  const result = db
    .prepare(`UPDATE model_documents SET status = ?, agent_note = ?, reviewed_at = ? WHERE id = ?`)
    .run(parsed.data.status, parsed.data.note ?? null, clock.iso(), req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const owner = db.prepare(`SELECT model_id FROM model_documents WHERE id = ?`).get(req.params.id) as { model_id: string };
  notifyModel(owner.model_id, 'documents');
  recordAudit(db, { actorUserId: req.user!.id, action: `model.document.${parsed.data.status}`, subjectId: req.params.id, ip: req.ip });
  res.json({ ok: true });
});

/**
 * Card payments as the issuer reports them. In live mode this is the issuer's
 * authorisation webhook (signed, server to server). In sandbox it lets the
 * agency, or a demo, push a payment through and watch the app update live.
 */
agencyModelRouter.post('/:modelId/card-payments', (req, res) => {
  if (getProvider().live) {
    res.status(404).json({ error: 'Not found.' });
    return;
  }
  const parsed = z
    .object({ amountPence: z.number().int().positive().max(1_000_000), merchant: z.string().trim().min(1).max(120) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Give an amount in pence and a merchant.' });
    return;
  }
  try {
    const result = recordCardPayment(getDb(), req.params.modelId, parsed.data);
    res.status(result.approved ? 201 : 402).json(result);
  } catch (error) {
    if (error instanceof WalletError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    throw error;
  }
});
