import { createHash, randomBytes } from 'node:crypto';
import { env } from '../env.js';

/**
 * The payment provider behind the model wallet: Stripe.
 *
 * The app never talks to Stripe directly; it talks to this interface. That
 * keeps the money logic (the ledger in wallet.ts) independent of the provider
 * and lets the whole journey run in a sandbox with no real funds.
 *
 * How each call maps onto Stripe in live mode (UK):
 *
 *   createModelAccount   Connect: POST /v1/accounts (one connected account per
 *                        model, which carries their KYC and their balance)
 *   addBankAccount       Connect: POST /v1/accounts/{id}/external_accounts
 *                        (UK sort code + account number, tokenised by Stripe;
 *                        we keep only the last digits)
 *   creditEarnings       Connect: POST /v1/transfers from the Genesis platform
 *                        balance to the model's connected account
 *   instantPayout        Connect: POST /v1/payouts with method=instant, on the
 *                        connected account (Faster Payments, usually seconds)
 *   issueCard            Issuing: POST /v1/issuing/cardholders, then
 *                        POST /v1/issuing/cards (type=virtual, currency=gbp)
 *   fundCard             Issuing: top up the Issuing balance and raise the
 *                        card's spending control by the same amount
 *   setCardFrozen        Issuing: POST /v1/issuing/cards/{id} status=inactive|active
 *   provisionAppleWallet Issuing push provisioning: the native iOS app calls
 *                        PKAddPaymentPassViewController and Stripe signs the
 *                        request via POST /v1/ephemeral_keys (issuing_card).
 *                        Needs Stripe's push provisioning approval and Apple's
 *                        in-app provisioning entitlement.
 */
export interface PaymentProvider {
  readonly name: 'sandbox' | 'stripe';
  readonly live: boolean;
  createModelAccount(input: { modelId: string; email: string; name: string }): Promise<{ accountRef: string }>;
  addBankAccount(input: {
    accountRef: string;
    accountHolder: string;
    sortCode: string;
    accountNumber: string;
  }): Promise<{ bankRef: string; bankName: string | null }>;
  creditEarnings(input: { accountRef: string; amountPence: number; idempotencyKey: string; description: string }): Promise<{
    transferRef: string;
  }>;
  instantPayout(input: {
    accountRef: string;
    bankRef: string;
    amountPence: number;
    idempotencyKey: string;
  }): Promise<{ ok: true; payoutRef: string } | { ok: false; reason: string }>;
  issueCard(input: { accountRef: string; name: string }): Promise<{
    cardRef: string;
    last4: string;
    expMonth: number;
    expYear: number;
  }>;
  fundCard(input: { cardRef: string; amountPence: number; idempotencyKey: string }): Promise<{ fundingRef: string }>;
  setCardFrozen(input: { cardRef: string; frozen: boolean }): Promise<void>;
  provisionAppleWallet(input: { cardRef: string }): Promise<{ provisioningRef: string }>;
}

// ---------------------------------------------------------------------------
// Sandbox: behaves like Stripe test mode, without the network.
// ---------------------------------------------------------------------------

const ref = (prefix: string) => `${prefix}_test_${randomBytes(9).toString('hex')}`;

/** Stable, readable fake numbers so the same input always gives the same output. */
const digits = (seed: string, count: number) =>
  BigInt(`0x${createHash('sha256').update(seed).digest('hex').slice(0, 15)}`)
    .toString()
    .slice(-count)
    .padStart(count, '0');

/**
 * Mirrors Stripe's test bank details: an account number ending 0002 is a
 * bank that rejects the payout, so the failure path can be exercised.
 */
export const SANDBOX_FAILING_ACCOUNT_SUFFIX = '0002';

export class SandboxProvider implements PaymentProvider {
  readonly name = 'sandbox' as const;
  readonly live = false;
  private failingBanks = new Set<string>();

  async createModelAccount() {
    return { accountRef: ref('acct') };
  }

  async addBankAccount(input: { accountNumber: string }) {
    const bankRef = ref('ba');
    if (input.accountNumber.endsWith(SANDBOX_FAILING_ACCOUNT_SUFFIX)) this.failingBanks.add(bankRef);
    return { bankRef, bankName: 'Sandbox Bank' };
  }

  async creditEarnings() {
    return { transferRef: ref('tr') };
  }

  async instantPayout(input: { bankRef: string }) {
    if (this.failingBanks.has(input.bankRef) || input.bankRef.startsWith('ba_fail')) {
      return { ok: false as const, reason: 'The receiving bank declined the payment.' };
    }
    return { ok: true as const, payoutRef: ref('po') };
  }

  async issueCard(input: { accountRef: string }) {
    const now = new Date();
    return {
      cardRef: ref('ic'),
      last4: digits(input.accountRef, 4),
      expMonth: now.getUTCMonth() + 1,
      expYear: now.getUTCFullYear() + 3,
    };
  }

  async fundCard() {
    return { fundingRef: ref('ibt') };
  }

  async setCardFrozen() {}

  async provisionAppleWallet() {
    return { provisioningRef: ref('ephkey') };
  }
}

// ---------------------------------------------------------------------------
// Stripe live adapter. Deliberately unimplemented until the Genesis Stripe
// account has Connect and Issuing enabled: every method fails loudly rather
// than pretending money moved.
// ---------------------------------------------------------------------------

class StripeNotConnected extends Error {
  constructor(method: string) {
    super(`Stripe adapter: ${method} is not connected yet. See payments/provider.ts for the endpoint it maps to.`);
  }
}

export class StripeProvider implements PaymentProvider {
  readonly name = 'stripe' as const;
  readonly live = true;

  constructor(readonly secretKey: string) {
    if (!secretKey) throw new Error('PAYMENT_PROVIDER=stripe needs STRIPE_SECRET_KEY.');
  }

  createModelAccount(): never {
    throw new StripeNotConnected('createModelAccount');
  }
  addBankAccount(): never {
    throw new StripeNotConnected('addBankAccount');
  }
  creditEarnings(): never {
    throw new StripeNotConnected('creditEarnings');
  }
  instantPayout(): never {
    throw new StripeNotConnected('instantPayout');
  }
  issueCard(): never {
    throw new StripeNotConnected('issueCard');
  }
  fundCard(): never {
    throw new StripeNotConnected('fundCard');
  }
  setCardFrozen(): never {
    throw new StripeNotConnected('setCardFrozen');
  }
  provisionAppleWallet(): never {
    throw new StripeNotConnected('provisionAppleWallet');
  }
}

let instance: PaymentProvider | null = null;

export function getProvider(): PaymentProvider {
  if (!instance) {
    instance = env.paymentProvider === 'stripe' ? new StripeProvider(env.stripeSecretKey) : new SandboxProvider();
  }
  return instance;
}

/** Test hook. */
export function setProvider(provider: PaymentProvider): void {
  instance = provider;
}
