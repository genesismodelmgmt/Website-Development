import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

const workDir = mkdtempSync(join(tmpdir(), 'genesis-model-test-'));
process.env.NODE_ENV = 'test';
process.env.DATABASE_FILE = join(workDir, 'test.db');
process.env.UPLOAD_DIR = join(workDir, 'uploads');
process.env.SESSION_SECRET = 'test-secret-that-is-definitely-long-enough';
process.env.LOGIN_ATTEMPT_LIMIT = '1000';
process.env.PAYMENT_PROVIDER = 'sandbox';
process.env.EARNINGS_CLEARING_HOURS = '24';
process.env.CARD_OPENING_BALANCE_PENCE = '100000';
process.env.CARD_WEEKLY_TOPUP_PENCE = '5000';

const { openDatabase, setDb, newId, nowIso } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { clock, DAY_MS, HOUR_MS } = await import('../src/clock.js');
const { seedTestModel, TEST_MODEL_EMAIL, TEST_MODEL_PASSWORD } = await import('../src/seedModel.js');
const { settle } = await import('../src/wallet.js');
const bcrypt = (await import('bcryptjs')).default;

const db = openDatabase(process.env.DATABASE_FILE!);
setDb(db);

let server: Server;
let baseUrl: string;

class Session {
  private cookie = '';

  async request(path: string, init: RequestInit = {}): Promise<{ status: number; body: any; raw: string }> {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        ...(typeof init.body === 'string' ? { 'content-type': 'application/json' } : {}),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...(init.headers ?? {}),
      },
    });
    for (const raw of response.headers.getSetCookie?.() ?? []) {
      const pair = raw.split(';')[0] ?? '';
      if (pair.startsWith('genesis_portal_session=')) this.cookie = pair;
    }
    const text = await response.text();
    let body: any = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return { status: response.status, body, raw: text };
  }

  get(path: string) {
    return this.request(path);
  }

  post(path: string, body?: unknown) {
    return this.request(path, { method: 'POST', body: JSON.stringify(body ?? {}) });
  }

  upload(path: string, bytes: Buffer, headers: Record<string, string>) {
    return this.request(path, {
      method: 'POST',
      body: bytes,
      headers: { 'content-type': 'application/octet-stream', ...headers },
    });
  }

  async login(email: string, password: string) {
    const res = await this.post('/api/auth/login', { email, password });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return this;
  }
}

const PASSWORD = 'Another-Model-2026';
const PDF = Buffer.from('%PDF-1.4\n% test document\n%%EOF\n');

/** A second, bare model: no jobs, no card, no bank account. */
function createOtherModel() {
  const userId = newId();
  const modelId = newId();
  db.prepare(
    `INSERT INTO users (id, email, full_name, password_hash, link_status, role, email_verified_at, created_at)
     VALUES (?, 'other.model@example.com', 'Other Model', ?, 'unlinked', 'model', ?, ?)`,
  ).run(userId, bcrypt.hashSync(PASSWORD, 4), nowIso(), nowIso());
  db.prepare(
    `INSERT INTO models (id, user_id, display_name, agent_name, agent_email, provider_account_ref, created_at)
     VALUES (?, ?, 'Other Model', 'Sophie Marlow', 'bookings@genesismodelmgmt.co.uk', 'acct_test_other', ?)`,
  ).run(modelId, userId, nowIso());
  return modelId;
}

function addJob(modelId: string, status: string, startOffsetDays: number, gross: number) {
  const id = newId();
  db.prepare(
    `INSERT INTO model_jobs (id, model_id, reference, client_name, title, job_type, status, start_date,
                             gross_fee_pence, commission_bps, net_fee_pence, created_at)
     VALUES (?, ?, ?, 'Test Client', 'Test job', 'campaign', ?, ?, ?, 2000, ?, ?)`,
  ).run(
    id,
    modelId,
    `T-${id.slice(0, 6)}`,
    status,
    new Date(clock.now().getTime() + startOffsetDays * DAY_MS).toISOString().slice(0, 10),
    gross,
    Math.round(gross * 0.8),
    nowIso(),
  );
  return id;
}

let otherModelId: string;
let staff: Session;

before(async () => {
  await seedTestModel(db);
  otherModelId = createOtherModel();

  db.prepare(
    `INSERT INTO users (id, email, full_name, password_hash, link_status, role, email_verified_at, created_at)
     VALUES (?, 'ops@genesismodelmgmt.co.uk', 'Ops', ?, 'unlinked', 'agency_admin', ?, ?)`,
  ).run(newId(), bcrypt.hashSync(PASSWORD, 4), nowIso(), nowIso());

  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  staff = await new Session().login('ops@genesismodelmgmt.co.uk', PASSWORD);
});

after(() => {
  server.close();
  clock.reset();
});

describe('test account', () => {
  it('signs in and shows bookings, balances and the card', async () => {
    const model = await new Session().login(TEST_MODEL_EMAIL, TEST_MODEL_PASSWORD);
    const { status, body } = await model.get('/api/model/overview');
    assert.equal(status, 200);
    assert.equal(body.model.displayName, 'Nadia Ellison');
    // 2,880 + 1,800 + 360 credited and cleared, less the 1,000 withdrawal.
    assert.equal(body.balances.availablePence, 404_000);
    // Yesterday's job: credited, still inside its 24 hours.
    assert.equal(body.balances.clearingPence, 144_000);
    assert.ok(body.upcomingJobs.length >= 2);
    assert.equal(body.card.openingBalancePence, 100_000);
    assert.equal(body.provider.name, 'Stripe');
    assert.equal(body.provider.mode, 'test');
  });

  it('keeps a model out of the client portal and a client out of the model app', async () => {
    const model = await new Session().login(TEST_MODEL_EMAIL, TEST_MODEL_PASSWORD);
    assert.equal((await model.get('/api/portal/overview')).status, 403);
    assert.equal((await model.get('/api/admin/models')).status, 403);
    assert.equal((await staff.get('/api/model/overview')).status, 403);
    assert.equal((await new Session().get('/api/model/overview')).status, 401);
  });
});

describe('earnings clear within 24 hours of sign-off', () => {
  it('is clearing at 23 hours and available at 24', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);
    const jobId = addJob(otherModelId, 'confirmed', 0, 50_000);

    const before = (await model.get('/api/model/wallet')).body.balances;
    assert.equal(before.availablePence, 0);

    const signed = await staff.post(`/api/admin/models/jobs/${jobId}/complete`);
    assert.equal(signed.status, 200);
    assert.equal(signed.body.job.payment, 'clearing');

    let balances = (await model.get('/api/model/wallet')).body.balances;
    assert.equal(balances.clearingPence, 40_000);
    assert.equal(balances.availablePence, 0);

    clock.advance(23 * HOUR_MS);
    balances = (await model.get('/api/model/wallet')).body.balances;
    assert.equal(balances.availablePence, 0, 'not yet');

    clock.advance(1 * HOUR_MS + 1000);
    balances = (await model.get('/api/model/wallet')).body.balances;
    assert.equal(balances.availablePence, 40_000);
    assert.equal(balances.clearingPence, 0);

    // Signing it off twice does not pay twice.
    assert.equal((await staff.post(`/api/admin/models/jobs/${jobId}/complete`)).status, 409);
    await settle(db, otherModelId);
    assert.equal((await model.get('/api/model/wallet')).body.balances.availablePence, 40_000);
  });
});

describe('instant withdrawals', () => {
  it('needs a bank account, pays instantly, and cannot overdraw', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);

    let res = await model.post('/api/model/withdrawals', { amountPence: 10_000 });
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'no_bank_account');

    res = await model.post('/api/model/bank-account', { accountHolder: 'Other Model', sortCode: '12-34-56', accountNumber: '12345678' });
    assert.equal(res.status, 200);
    assert.equal(res.body.bankAccount.accountMasked, '****5678');
    // Only the last digits are stored.
    const stored = db.prepare(`SELECT * FROM payout_accounts WHERE model_id = ?`).get(otherModelId) as Record<string, unknown>;
    assert.ok(!JSON.stringify(stored).includes('12345678'));

    res = await model.post('/api/model/withdrawals', { amountPence: 40_001 });
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'insufficient_funds');

    res = await model.post('/api/model/withdrawals', { amountPence: 15_000 });
    assert.equal(res.status, 201);
    assert.equal(res.body.withdrawal.status, 'paid');
    assert.equal(res.body.balances.availablePence, 25_000);
  });

  it('puts the money back when the bank rejects the payout', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);
    // The sandbox, like Stripe test mode, rejects accounts ending 0002.
    await model.post('/api/model/bank-account', { accountHolder: 'Other Model', sortCode: '123456', accountNumber: '00000002' });

    const res = await model.post('/api/model/withdrawals', { amountPence: 5_000 });
    assert.equal(res.status, 502);
    assert.equal(res.body.withdrawal.status, 'failed');
    assert.equal(res.body.balances.availablePence, 25_000);
  });

  it('cannot spend the same pound twice under concurrent requests', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);
    await model.post('/api/model/bank-account', { accountHolder: 'Other Model', sortCode: '123456', accountNumber: '87654321' });

    const results = await Promise.all(
      Array.from({ length: 5 }, () => model.post('/api/model/withdrawals', { amountPence: 10_000 })),
    );
    const paid = results.filter((r) => r.status === 201).length;
    assert.equal(paid, 2, '25,000 available covers two 10,000 withdrawals, not five');
    assert.equal((await model.get('/api/model/wallet')).body.balances.availablePence, 5_000);
  });
});

describe('the Genesis card', () => {
  it('opens at 1,000 pounds and adds 50 pounds every week, once', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);
    assert.equal((await model.get('/api/model/card')).body.card, null);

    const issued = await model.post('/api/model/card/issue');
    assert.equal(issued.status, 201);
    assert.equal((await model.get('/api/model/card')).body.balancePence, 100_000);

    clock.advance(7 * DAY_MS + 1000);
    assert.equal((await model.get('/api/model/card')).body.balancePence, 105_000);

    clock.advance(14 * DAY_MS);
    await settle(db, otherModelId);
    await settle(db, otherModelId);
    const card = (await model.get('/api/model/card')).body;
    assert.equal(card.balancePence, 115_000, 'three weeks, three top-ups, however often it settles');
    assert.equal(card.entries.filter((e: { kind: string }) => e.kind === 'card_topup').length, 3);

    // Issuing again returns the same card rather than a second opening balance.
    await model.post('/api/model/card/issue');
    assert.equal((await model.get('/api/model/card')).body.balancePence, 115_000);
  });

  it('adds to Apple Wallet and freezes', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);
    let res = await model.post('/api/model/card/apple-wallet');
    assert.equal(res.status, 200);
    assert.ok(res.body.card.appleWalletAddedAt);

    res = await model.post('/api/model/card/freeze', { frozen: true });
    assert.equal(res.body.card.status, 'frozen');
    res = await model.post('/api/model/card/freeze', { frozen: false });
    assert.equal(res.body.card.status, 'active');
  });
});

describe('documents to the agent', () => {
  it('accepts a PDF, refuses anything that is not a document or photo', async () => {
    const model = await new Session().login('other.model@example.com', PASSWORD);

    let res = await model.upload('/api/model/documents', PDF, {
      'x-document-category': 'tax',
      'x-document-title': encodeURIComponent('UTR letter'),
      'x-file-name': encodeURIComponent('utr.pdf'),
      'x-document-message': encodeURIComponent('As requested'),
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.document.mimeType, 'application/pdf');

    // A script renamed to .pdf is still a script.
    res = await model.upload('/api/model/documents', Buffer.from('<script>alert(1)</script>'), {
      'x-document-category': 'tax',
      'x-document-title': 'x',
      'x-file-name': 'evil.pdf',
    });
    assert.equal(res.status, 415);

    const list = (await model.get('/api/model/documents')).body.documents;
    assert.equal(list.length, 1);
    const file = await model.get(`/api/model/documents/${list[0].id}/file`);
    assert.equal(file.status, 200);
    assert.ok(file.raw.startsWith('%PDF'));

    // The agency sees it and can review it.
    const desk = (await staff.get('/api/admin/models')).body;
    assert.ok(desk.documents.some((d: { id: string }) => d.id === list[0].id));
    assert.equal((await staff.post(`/api/admin/models/documents/${list[0].id}/review`, { status: 'reviewed' })).status, 200);
  });
});

describe('one model cannot reach another', () => {
  it('returns 404 for another model\'s booking and document', async () => {
    const nadia = await new Session().login(TEST_MODEL_EMAIL, TEST_MODEL_PASSWORD);
    const other = await new Session().login('other.model@example.com', PASSWORD);

    const nadiaJobs = (await nadia.get('/api/model/jobs?scope=past')).body.jobs;
    const nadiaDocs = (await nadia.get('/api/model/documents')).body.documents;
    assert.ok(nadiaJobs.length > 0 && nadiaDocs.length > 0);

    assert.equal((await other.get(`/api/model/jobs/${nadiaJobs[0].id}`)).status, 404);
    assert.equal((await other.get(`/api/model/documents/${nadiaDocs[0].id}/file`)).status, 404);
    assert.equal((await nadia.get(`/api/model/jobs/${nadiaJobs[0].id}`)).status, 200);
  });
});

describe('live updates, card payments and statements', () => {
  it('pushes a card payment to an open app the moment it happens', async () => {
    const nadia = await new Session().login(TEST_MODEL_EMAIL, TEST_MODEL_PASSWORD);
    const cookie = (nadia as unknown as { cookie: string }).cookie;
    const modelId = (db.prepare(`SELECT m.id FROM models m JOIN users u ON u.id = m.user_id WHERE u.email = ?`).get(TEST_MODEL_EMAIL) as { id: string }).id;

    const controller = new AbortController();
    const stream = await fetch(`${baseUrl}/api/model/stream`, { headers: { cookie }, signal: controller.signal });
    assert.equal(stream.status, 200);
    assert.match(stream.headers.get('content-type') ?? '', /text\/event-stream/);
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const heard = (async () => {
      while (!received.includes('event: update')) {
        const { value, done } = await reader.read();
        if (done) break;
        received += decoder.decode(value);
      }
    })();

    const before = (await nadia.get('/api/model/card')).body.balancePence;
    const paid = await staff.post(`/api/admin/models/${modelId}/card-payments`, { amountPence: 1250, merchant: 'Coffee, Shoreditch' });
    assert.equal(paid.status, 201);
    assert.equal(paid.body.balancePence, before - 1250);

    await Promise.race([heard, new Promise((_, reject) => setTimeout(() => reject(new Error('no live update')), 3000))]);
    controller.abort();
    assert.match(received, /"kind":"card"/);
    assert.equal((await nadia.get('/api/model/card')).body.balancePence, before - 1250);
  });

  it('declines a payment on a frozen card or beyond the balance', async () => {
    const other = await new Session().login('other.model@example.com', PASSWORD);
    await other.post('/api/model/card/freeze', { frozen: true });
    let res = await staff.post(`/api/admin/models/${otherModelId}/card-payments`, { amountPence: 500, merchant: 'Taxi' });
    assert.equal(res.status, 402);
    assert.equal(res.body.reason, 'Card frozen');
    await other.post('/api/model/card/freeze', { frozen: false });

    res = await staff.post(`/api/admin/models/${otherModelId}/card-payments`, { amountPence: 999_999, merchant: 'Too much' });
    assert.equal(res.status, 402);
    assert.equal(res.body.reason, 'Insufficient balance');
    // A client cannot push card payments.
    assert.equal((await other.post(`/api/admin/models/${otherModelId}/card-payments`, { amountPence: 1, merchant: 'x' })).status, 403);
  });

  it('builds a monthly statement whose running balance adds up', async () => {
    const nadia = await new Session().login(TEST_MODEL_EMAIL, TEST_MODEL_PASSWORD);
    const first = (await nadia.get('/api/model/card/statement')).body;
    assert.equal(first.issuer, 'Lloyds Bank');
    assert.ok(first.statement.months.length >= 1);

    for (const { month } of first.statement.months) {
      const s = (await nadia.get(`/api/model/card/statement?month=${month}`)).body.statement;
      assert.equal(s.closingPence, s.openingPence + s.moneyInPence - s.moneyOutPence);
      if (s.lines.length) assert.equal(s.lines[0].balancePence, s.closingPence, 'newest line carries the closing balance');
    }
    const all = first.statement.months.map((m: { month: string }) => m.month).sort();
    const last = (await nadia.get(`/api/model/card/statement?month=${all[all.length - 1]}`)).body.statement;
    assert.equal(last.closingPence, (await nadia.get('/api/model/card')).body.balancePence);
  });
});
