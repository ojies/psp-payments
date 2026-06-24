/**
 * Pricing & Hedging Engine - interface draft (v0.1)
 * =================================================
 *
 * Implements DESIGN.md §9 ("Service Operations, Pricing & Hedging"). This module is the
 * Fiat Service's treasury brain: it sources a trustworthy BTC/NGN rate, issues short-lived
 * signed quotes, and keeps the Service market-neutral by hedging the price-risk window.
 *
 * Direction of risk (DESIGN §9.2): the Service pays NGN first and is owed BTC, so during
 * the funding→liquidation window it is **long BTC**. The hedge is therefore a **short** of
 * the same size, opened at funding and closed when the claimed BTC is liquidated.
 *
 * Design principles
 * -----------------
 *  - **No floats for money.** All amounts are integer minor units (bigint); all rates are
 *    fixed-point decimal strings. IEEE floats are forbidden anywhere a cent/sat matters.
 *  - **Quotes are signed and short-lived.** A quote binds a rate for ~30-120s; the contract
 *    later holds the Service to it (it becomes the order's `rate_quote`, DESIGN §5.2).
 *  - **Fail closed.** If feeds disagree, go stale, or a hedge/PSP venue is down, the circuit
 *    breaker halts quoting. Never quote a rate you can't both source NGN at and hedge.
 *  - **Lifecycle hooks are idempotent.** onOrderFunded / onBtcReleased / onOrderUnwound may
 *    be retried; implementations must dedupe by orderId.
 *
 * Wiring to the order state machine (docs/order-lifecycle.md):
 *    QUOTED     ← PricingEngine.quote()
 *    FUNDED     → HedgingEngine.onOrderFunded()   (open short, reserve float)
 *    RELEASED   → HedgingEngine.onBtcReleased()   (liquidate BTC, close short)
 *    REFUNDED   → HedgingEngine.onOrderUnwound()  (close short, no BTC received)
 */

/* ------------------------------------------------------------------ *
 * Units & branded primitives
 * ------------------------------------------------------------------ */

type Brand<T, B extends string> = T & { readonly __brand: B };

/** On-chain bitcoin, integer satoshis. */
export type Satoshis = Brand<bigint, "Satoshis">;
/** Naira minor unit; 1 NGN = 100 kobo. */
export type Kobo = Brand<bigint, "Kobo">;
/** US dollar minor unit; 1 USD = 100 cents. Used for hedge-venue margin. */
export type UsdCents = Brand<bigint, "UsdCents">;
/** Milliseconds since the Unix epoch. */
export type UnixMillis = Brand<number, "UnixMillis">;

/** Fixed-point decimal as a string, e.g. "98231500.50" NGN per BTC. Never an IEEE float. */
export type Decimal = string;
/** Lowercase hex, no 0x prefix. */
export type Hex = string;
/** Basis points (1 bp = 0.01%). */
export type Bps = number;

export type OrderId = string;
export type CurrencyPair = "BTC/USD" | "USD/NGN" | "BTC/NGN";

/* ------------------------------------------------------------------ *
 * Rate sourcing (DESIGN §9.1)
 * ------------------------------------------------------------------ */

export interface PriceTick {
  venue: string;
  pair: CurrencyPair;
  /** Units of quote currency per 1 unit of base (e.g. NGN per BTC). */
  rate: Decimal;
  bid?: Decimal;
  ask?: Decimal;
  /** Timestamp reported by the feed. */
  asOf: UnixMillis;
  /** When we received it (for staleness checks). */
  receivedAt: UnixMillis;
}

/** A single upstream price source (an exchange, an index, an OTC/FX desk). */
export interface PriceFeed {
  readonly id: string;
  readonly pair: CurrencyPair;
  /** Latest tick, or null if the feed is unavailable. */
  latest(): Promise<PriceTick | null>;
}

export interface AggregatedRate {
  pair: CurrencyPair;
  /** Median across surviving sources - the value used for pricing. */
  median: Decimal;
  /** Ticks that contributed after outlier + staleness rejection. */
  samples: PriceTick[];
  /** Ticks dropped as outliers or stale (kept for audit). */
  rejected: PriceTick[];
  /** Dispersion of survivors (e.g. MAD) in bps - feeds the circuit breaker. */
  dispersionBps: Bps;
  asOf: UnixMillis;
}

/**
 * Combines per-pair feeds into a robust median. For BTC/NGN it composes
 * BTC/USD (liquid spot venues) × USD/NGN (the rate the Service can ACTUALLY source
 * or holds naira at - not a headline rate it can't transact), per DESIGN §9.1.
 */
export interface RateAggregator {
  aggregate(pair: CurrencyPair): Promise<AggregatedRate>;
  /** Composed effective BTC/NGN mid (BTC/USD × USD/NGN, or a direct BTC/NGN feed). */
  btcNgnMid(): Promise<AggregatedRate>;
}

/* ------------------------------------------------------------------ *
 * Spread (DESIGN §9.5)
 * ------------------------------------------------------------------ */

export interface SpreadBreakdown {
  networkFee: Kobo;
  pspFee: Kobo;
  /** Expected funding-rate cost of holding the short over the expected window. */
  expectedHedgeCost: Kobo;
  /** σ-scaled buffer sized to the WORST-case window (incl. the refund timelock T). */
  volatilityBuffer: Kobo;
  margin: Kobo;
  /** Total spread over mid, in bps (for transparency / monitoring). */
  totalBps: Bps;
}

export interface SpreadInput {
  midBtcNgn: Decimal;
  sizeBtc: Satoshis;
  /** Recent BTC volatility, annualized or per-window, in bps. */
  volatilityBps: Bps;
  /** Worst-case time to resolve an order = settlement + dispute + refund timelock T. */
  worstCaseWindowMs: number;
  /** Typical time to liquidate and close the hedge. */
  expectedWindowMs: number;
  fundingRateBps: Bps;
}

export interface SpreadEngine {
  compute(input: SpreadInput): SpreadBreakdown;
}

/* ------------------------------------------------------------------ *
 * Quotes (DESIGN §9.1, §5.2)
 * ------------------------------------------------------------------ */

export interface QuoteRequest {
  direction: "BTC_TO_NGN"; // v0.1 only
  /** Provide exactly one of sendBtc / payoutNgn. */
  sendBtc?: Satoshis;
  payoutNgn?: Kobo;
  /** Binds the verified recipient - SHA256(bank_code||account_number||normalized_name). */
  recipientHash: Hex;
}

export interface Quote {
  quoteId: string;
  direction: "BTC_TO_NGN";
  /** BTC Alice must lock. */
  sendBtc: Satoshis;
  /** NGN Emeka receives. */
  payoutNgn: Kobo;
  /** All-in effective rate after spread (NGN per BTC). */
  rateBtcNgn: Decimal;
  /** Mid before spread, for transparency/audit. */
  midBtcNgn: Decimal;
  spread: SpreadBreakdown;
  recipientHash: Hex;
  quotedAt: UnixMillis;
  /** Short: typically quotedAt + 30..120s. */
  expiresAt: UnixMillis;
  /** Signature over canonical(quote without sig) by the Service's pricing key. */
  sig: Hex;
}

export interface QuoteVerification {
  valid: boolean;
  expired: boolean;
  signatureOk: boolean;
  reason?: string;
}

export interface PricingStatus {
  quoting: boolean;
  haltReason?: CircuitBreakerReason;
  feeds: Array<{ pair: CurrencyPair; sources: number; dispersionBps: Bps; stale: boolean }>;
}

export interface PricingEngine {
  /** Issue a signed quote. Rejects with QuotingHalted if the circuit breaker is open. */
  quote(req: QuoteRequest): Promise<Quote>;
  /** Re-check a quote at funding time: signature validity + not expired. */
  verifyQuote(quote: Quote): QuoteVerification;
  status(): PricingStatus;
}

/* ------------------------------------------------------------------ *
 * Hedging (DESIGN §9.2, §9.3)
 * ------------------------------------------------------------------ */

export interface HedgePosition {
  orderId: OrderId;
  venue: string;
  side: "SHORT"; // long BTC inventory → short to neutralize
  sizeBtc: Satoshis;
  entryRateBtcNgn: Decimal;
  openedAt: UnixMillis;
  status: "OPEN" | "CLOSING" | "CLOSED";
  closedAt?: UnixMillis;
  realizedPnlKobo?: Kobo;
}

export interface LiquidationResult {
  soldBtc: Satoshis;
  /** NGN realized from selling the claimed BTC (possibly via BTC→USDT→NGN). */
  receivedKobo: Kobo;
  hedge: HedgePosition;
  /** Net P&L for the order = realized inventory + hedge − quoted obligation. */
  netPnlKobo: Kobo;
}

export interface NetExposure {
  /** Open long BTC inventory NOT covered by a short. */
  unhedgedBtc: Satoshis;
  openHedgeBtc: Satoshis;
  withinCaps: boolean;
}

export interface HedgingEngine {
  /** FUNDED: open an offsetting short of sizeBtc and reserve NGN float. Idempotent per orderId. */
  onOrderFunded(orderId: OrderId, sizeBtc: Satoshis, quote: Quote): Promise<HedgePosition>;
  /** RELEASED: liquidate the claimed BTC and close the short. Idempotent per orderId. */
  onBtcReleased(orderId: OrderId, claimedBtc: Satoshis): Promise<LiquidationResult>;
  /** REFUNDED/aborted with no payout: close the short (no BTC received). Idempotent. */
  onOrderUnwound(orderId: OrderId): Promise<void>;

  position(orderId: OrderId): Promise<HedgePosition | null>;
  netDelta(): Promise<NetExposure>;
}

/* ------------------------------------------------------------------ *
 * Treasury & float (DESIGN §9.4)
 * ------------------------------------------------------------------ */

export interface TreasurySnapshot {
  ngnFloatKobo: Kobo;
  /** Float already earmarked for in-flight payouts. */
  ngnReservedKobo: Kobo;
  btcWorkingSats: Satoshis;
  hedgeMarginUsdCents: UsdCents;
  /** Alert/halt threshold for available float. */
  ngnFloatFloorKobo: Kobo;
}

export interface Treasury {
  snapshot(): Promise<TreasurySnapshot>;
  /** Can we pay this NGN now without breaching the float floor? */
  canPayout(amountNgn: Kobo): Promise<boolean>;
  /** Earmark float for an in-flight payout (idempotent per orderId). */
  reserve(orderId: OrderId, amountNgn: Kobo): Promise<void>;
  /** Un-earmark on completion/abort (idempotent per orderId). */
  release(orderId: OrderId): Promise<void>;
}

/* ------------------------------------------------------------------ *
 * Risk limits & circuit breaker (DESIGN §9.3)
 * ------------------------------------------------------------------ */

export interface RiskLimits {
  maxOrderBtc: Satoshis;
  /** Cap on total open long BTC not covered by shorts. */
  maxUnhedgedBtc: Satoshis;
  /** Halt if surviving price sources disagree beyond this. */
  maxFeedDispersionBps: Bps;
  maxFeedAgeMs: number;
  minFeedSources: number;
}

export type CircuitBreakerReason =
  | "FEED_DISPERSION"
  | "FEED_STALE"
  | "INSUFFICIENT_SOURCES"
  | "HEDGE_VENUE_DOWN"
  | "PSP_DOWN"
  | "EXPOSURE_CAP"
  | "FLOAT_FLOOR"
  | "MANUAL";

export interface CircuitBreaker {
  /** true = quoting halted. */
  readonly open: boolean;
  readonly reason?: CircuitBreakerReason;
  /** Re-evaluate all conditions against current feeds/exposure/venues. */
  check(): Promise<void>;
  trip(reason: CircuitBreakerReason, note?: string): void;
  reset(reason: CircuitBreakerReason): void;
}

/* ------------------------------------------------------------------ *
 * Venue adapters (DESIGN §9.3)
 * ------------------------------------------------------------------ */

export interface VenueHealth {
  up: boolean;
  latencyMs?: number;
  note?: string;
}

export interface VenueOrder {
  venue: string;
  ref: string;
  filledBtc?: Satoshis;
  avgRate?: Decimal;
  feeKobo?: Kobo;
}

/** Perp / dated futures used to hold the short hedge. */
export interface DerivativesVenue {
  readonly id: string;
  openShort(sizeBtc: Satoshis): Promise<VenueOrder>;
  closeShort(positionRef: string, sizeBtc: Satoshis): Promise<VenueOrder>;
  fundingRateBps(): Promise<Bps>;
  health(): Promise<VenueHealth>;
}

/** Spot venue used to liquidate claimed BTC (BTC → USDT or NGN). */
export interface SpotVenue {
  readonly id: string;
  sell(sizeBtc: Satoshis, into: "USDT" | "NGN"): Promise<VenueOrder>;
  health(): Promise<VenueHealth>;
}

/** USD/NGN sourcing and (where available) NDF hedging of the residual FX leg. */
export interface FxVenue {
  readonly id: string;
  rateUsdNgn(): Promise<PriceTick>;
  /** Optional - NDF liquidity is thin at retail size (DESIGN §9.3). */
  openNdf?(notionalUsd: UsdCents, tenorDays: number): Promise<VenueOrder>;
  health(): Promise<VenueHealth>;
}

/* ------------------------------------------------------------------ *
 * Errors
 * ------------------------------------------------------------------ */

export class QuotingHalted extends Error {
  constructor(public readonly cbReason: CircuitBreakerReason, note?: string) {
    super(`quoting halted: ${cbReason}${note ? ` (${note})` : ""}`);
    this.name = "QuotingHalted";
  }
}

export class InsufficientFloat extends Error {
  constructor(public readonly requestedKobo: Kobo) {
    super(`insufficient NGN float for payout of ${requestedKobo} kobo`);
    this.name = "InsufficientFloat";
  }
}

/* ------------------------------------------------------------------ *
 * Facade - composes the engine and exposes the order-lifecycle hooks
 * ------------------------------------------------------------------ */

export interface PricingHedgingConfig {
  limits: RiskLimits;
  /** Short quote validity in ms (e.g. 30_000..120_000). */
  quoteTtlMs: number;
}

export interface PricingHedgingService {
  readonly pricing: PricingEngine;
  readonly hedging: HedgingEngine;
  readonly treasury: Treasury;
  readonly breaker: CircuitBreaker;

  /** Periodic tick: refresh feeds, re-check the breaker, rebalance float/margin. */
  heartbeat(): Promise<void>;
}
