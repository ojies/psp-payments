# Pricing & Hedging

How the Fiat Service sources a BTC/NGN rate, quotes it, and stays market-neutral across
the price-risk window. The engine interface is in
[`src/pricing/pricing-hedging.ts`](../src/pricing/pricing-hedging.ts);
[`DESIGN.md §9`](../DESIGN.md#9-service-operations) is the overview.

## 1. Rate sourcing (BTC/NGN)

The quote is built in two legs, because no single feed gives a trustworthy BTC/NGN:

- **BTC/USD** - the **median of N reputable spot venues** (e.g. Coinbase, Kraken, Binance,
  plus a composite index). Reject outliers (> k·MAD from the median) and stale ticks
  (age > a few seconds). This leg is liquid and easy to source honestly.
- **USD/NGN** - the hard leg. Nigeria has a wide gap between the **official / NAFEM
  window** rate and the **parallel** rate, and naira is capital-controlled. Price off the
  rate at which the Service can *actually* source or already holds NGN - its real liquidity
  venues (licensed FX partner, OTC desks, regulated P2P), **not** a headline rate it can't
  transact at. Equivalently, source **BTC/NGN directly** from those local venues.
- **Mid** = `BTC/USD × USD/NGN` (or the direct BTC/NGN mid).
- **Quote** = mid adjusted by the spread (§5), emitted as a **short-lived signed quote
  token** `{quote_id, btc_ngn, amount_ngn, quoted_at, expires_at}` with `expires_at` ~30-
  120 s out. This signed quote becomes the order's `rate_quote` and binds the terms Alice
  agreed to before funding.

## 2. Where the price risk actually is

The exposure window is **from the naira payout (when the Service has paid `Y` NGN and is
firmly owed `X` BTC) until it has liquidated the claimed BTC back to NGN**. Before payout
the Service holds no BTC and has paid nothing, so it has **no** BTC exposure to hedge - and
it can still abort (see [`ISSUES.md` #3](../ISSUES.md), the free-option problem). The
quote→funding gap is a separate, smaller risk that short quote validity handles by forcing
a re-quote.

In that window the Service is **long `X` BTC**: if BTC/NGN falls before it sells, the
recovered NGN < the `Y` it paid → loss. The hedge is therefore a **short** of size `X`,
opened **at payout** (not at funding - hedging earlier shorts a position the Service may
never hold).

## 3. Hedging the window

- **Delta-neutral short.** At the moment the naira payout is made, open an offsetting
  **short BTC** position of size `X` on a derivatives venue (perp or dated future). Close
  it when the claimed BTC is sold to refill the NGN float. Spot moves on the long inventory
  and the short cancel; the cost is funding rate + fees, priced into the spread. Primary
  hedge.
- **Stablecoin fast-liquidation.** On release, convert `X` BTC → USDT immediately to
  collapse the BTC-price window to seconds; the residual is then only USD/NGN. Pairs with
  (and shrinks) the delta-neutral short.
- **NGN / FX leg.** USD/NGN is the residual risk and is genuinely hard to hedge -
  deliverable forwards are restricted and **NDF** liquidity is thin at retail size. Practical
  controls: hold a working **NGN float** (no per-tx FX conversion), rebalance it periodically
  via the OTC/FX partner, bake an **FX buffer** into the spread, keep quote validity short,
  and use USD/NGN **NDFs where available** for the aggregate position.
- **Exposure caps + circuit breaker.** Cap total open *un-hedged* BTC delta and per-order
  size; **halt quoting** if price sources disagree beyond a threshold, a feed goes stale, or
  the hedge venue / PSP is unavailable. Never quote a rate you can't both source NGN at and
  hedge.

## 4. Treasury & float

- **NGN float** sized to `throughput × (settlement + release lag)` plus a safety buffer, so
  payouts never block on liquidity.
- **BTC/USDT working balance** for hedge margin and fast liquidation.
- **Automated rebalancing** between NGN, USDT, and hedge-venue margin; alerting on float
  drawdown.

## 5. Spread composition

The quoted spread over mid must cover, at minimum:

```
spread ≈ network/withdrawal fees
       + PSP payout fee
       + expected hedge cost   (funding rate × expected window)
       + volatility buffer     (σ-scaled, sized to the worst-case window, incl. timelock T)
       + margin
```

The **volatility buffer** is the key safety term: it must cover an adverse BTC move over the
*worst-case* window - an order that ends up taking the full refund-timelock `T` to resolve -
so a slow/failed order can't turn into a loss even before the hedge.
