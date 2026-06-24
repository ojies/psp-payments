# Bitcoin → Naira Fiat Payout Service — Design Draft

**Status:** Draft v0.1

**Date:** 2026-06-24

---

## 1. Summary

A service that lets a Bitcoin holder (Alice) pay a Nigerian recipient (Emeka) in naira
to a local bank account. Alice locks BTC into a programmable **WASM escrow contract**
that controls a Bitcoin **UTXO/VTXO** — an on-chain UTXO, or an off-chain VTXO (virtual
UTXO) that unilaterally exits to the same script, keeping per-payment fees low. The
**Fiat Service** pays Emeka in naira first — through its **payout PSP** — which yields a
`payment_id`; an **authenticated settlement confirmation that the Service cannot forge**
is then fed to the contract (a rail/PSP *public-key-signed* receipt, or one the
independent Cosigner fetches and verifies itself — see §4, since the PSP is the Service's
own provider). The **Cosigner** *runs the contract VM*: it deterministically executes
the WASM escrow logic, which checks that confirmation against the order's committed
terms and, if they match, authorizes release of the BTC to the Service. If the fiat leg
never completes, Alice reclaims her BTC via a native, consensus-enforced timelock
refund.

**Custody.** This is an **escrow** model, not "non-custodial." While locked, the BTC is
controlled by a deterministic contract over a **three-signer multisig** (User /
Fiat Service / Cosigner) — not by the Service directly, and not by any single party.
Alice's protection is that (a) the release logic is reproducible code she can audit
before funding, and (b) she retains a **self-custodial timelock refund** that needs no
Cosigner or Service cooperation. So custody during the lock window is shared/escrowed;
the sender keeps a unilateral exit.

**On the Cosigner.** It is **not a trusted oracle exercising judgment** — it is an
executor of deterministic contract code whose output anyone can re-derive and verify,
hardened by splitting signing across three parties — User / Service / Cosigner, the
Cosigner optionally an internal threshold (§4). Trust reduces to (a) the determinism of
the VM, (b) no Cosigner–Service collusion, and (c) the authenticity of the settlement
input — an authenticated rail/PSP confirmation the Service cannot forge (§4).

---

## 2. Goals / Non-Goals

### Goals
- Send value from a BTC wallet → Nigerian bank account (naira) in one user action.
- **Fiat-first settlement**: BTC is only released after the naira payment is provably
  done, so the Service is never out-of-pocket and Alice's BTC is never released
  without payout.
- Minimize on-chain footprint and fees (funds held as a UTXO or off-chain VTXO; one
  funding + one settlement spend per order, no per-step on-chain transactions).
- Provide a **refund path** for Alice if payout fails or times out — no funds are
  permanently stuck, and the refund needs no executor cooperation.
- Keep the Service trust-minimized: it cannot take Alice's BTC without a valid,
  rail-signed naira settlement that the deterministic escrow contract accepts.

### Non-Goals (v0.1)
- Naira → BTC (the reverse direction). Designed for later.
- Recipient touching Bitcoin. Emeka receives plain naira to a bank account; he never
  holds a key or an output.
- Fully trustless fiat verification. The contract verifies a *signed* settlement
  message from the payment rail/PSP, so residual trust sits with the rail's signing key
  and data feed — not with executor discretion. We minimize, not eliminate, this.
- Multi-currency. Naira only at launch.

---

## 3. Actors

| Actor | Holds | Role |
|---|---|---|
| **Alice** | BTC wallet | Sender. Locks BTC into the escrow contract; keeps a self-custodial timelock refund. |
| **Emeka** | Nigerian bank account (naira) | Recipient. Receives naira. Never touches BTC. |
| **Fiat Service** | Naira liquidity (NGN float), always online | Verifies Emeka's bank details, pays out naira, then submits the signed settlement to the contract to claim BTC. |
| **Cosigner (contract executor)** | A signing key (optionally an internal `t-of-n` set) + the WASM contract VM | **Runs** the deterministic escrow contract: executes the WASM, which verifies the settlement message against committed terms. On `Release` it co-signs the release leaf (with the Fiat Service); on `Refund` it co-signs the cooperative-refund leaf (with the User). Not a discretionary oracle. |
| **Payout PSP / rail** | Naira settlement; ideally a signing key | The licensed provider the **Service** uses to credit Emeka; returns `payment_id` + a payout receipt. The fiat-leg authenticity anchor is an authenticated settlement confirmation the **Service cannot forge** — ideally a rail/PSP **public-key-signed** receipt the contract verifies in-VM, otherwise one the independent Cosigner fetches/verifies via its **own** rail/NIBSS access (§4). A Service-relayed HMAC webhook alone is *not* sufficient. |

**Escrow signers.** The escrow UTXO/VTXO is a Taproot multisig among three keys — the
**User (Alice)**, the **Fiat Service**, and the **Cosigner** — combined differently per
spend path (§5.1). No single key can move the funds.

---

## 4. Trust Model

The Cosigner is **not** a trusted oracle that decides "did the naira arrive." It runs a
deterministic WASM contract whose output is a pure function of its inputs. The security
argument splits into three checkable parts:

- **VM determinism.** Given the same contract bytecode and the same inputs, every
  executor produces the same release/refund decision. Anyone can re-run the WASM and
  verify the result — there is no discretion to abuse.
- **Authority is split across three named signers, not one party.** The escrow
  UTXO/VTXO is a Taproot multisig among the **User (Alice)**, the **Fiat Service**, and
  the **Cosigner**, combined per spend path (§5.1):
  - *Release* (BTC → Service) needs **Cosigner + Fiat Service**. The Cosigner adds its
    signature only when the deterministic WASM returns `Release` *and* the spend pays
    the Service — so the Service cannot self-release, and the Cosigner cannot release to
    anyone but the Service.
  - *Refund* (BTC → User) is the **User alone** after timelock `T`, or **Cosigner + User**
    cooperatively before `T`. The User's exit never depends on the Service.

  The Cosigner role MAY itself be run as an internal `t-of-n` set (FROST) so no single
  node embodies it — recommended for decentralization, but secondary to the three-signer
  split above.
- **Input authenticity (and who the PSP really is).** The one thing the VM cannot derive
  itself is whether Emeka was credited. Note the PSP that moves the naira is the
  **Service's own provider**, so its confirmation is *not* a neutral oracle — and most
  PSPs today return an API response / webhook authenticated with an **HMAC shared secret
  the Service holds**, which the Service could forge. So the requirement is an
  authenticated confirmation the **Service cannot forge**, via one of:
  - a **public-key-signed** settlement receipt from the rail/PSP (or NIBSS / the
    receiving bank), verified in-VM — ideal, but needs rail support; or
  - the **independent Cosigner** querying the rail/PSP/NIBSS with its **own** credentials,
    verifying the credit against committed terms, and signing that result — the practical
    fallback, and still deterministic (it checks an authoritative record, it does not
    exercise discretion).

  Either way, residual trust is the *authoritative settlement source* plus whoever holds
  the verifying key — never the Service's own say-so. Require multiple independent
  confirmations for higher-value orders.

  **Concretely (Cosigner-fetch model).** The PSP returns a `payment_id` for the payout
  (not known at funding time, so not in the order commitment). It is delivered to the
  Cosigner **encoded/encrypted to the Cosigner's key**, so a relaying Service can neither
  read nor alter it. The Cosigner decodes it, extracts the `payment_id`, and **queries
  the PSP itself** (its own credentials) for that payment's status, amount, and credited
  account, then checks them against the committed terms. Because a pure WASM VM cannot
  make network calls, the lookup happens in the Cosigner *host*; the Cosigner turns the
  PSP's answer into a confirmation signed with its **own** key, and that signed
  confirmation is the deterministic input `evaluate` checks (so the contract's
  `RAIL_PUBKEY` is the Cosigner's confirmation key here). The Service only ever supplies a
  `payment_id` to look up — never the proof of settlement itself.

Bounded downsides:
- **Alice**: worst case her BTC is locked until the **native timelock refund** `T`, then
  she reclaims it on-chain *without needing the VM or any executor* — her exit does not
  depend on contract or executor liveness.
- **Service**: pays naira first; once a valid rail-signed settlement exists, the contract
  will release the BTC. Residual exposure is BTC price volatility between lock and
  release (§9, hedging) — not counterparty discretion.

> The weak case remains the Cosigner being the *same entity* as the Service. Keep the
> Cosigner operationally independent (and optionally an internal `t-of-n` set) so
> collusion, not one party's say-so, is the bar for theft.

---

## 5. The Escrow Contract

The "programmable bitcoin interface" is a **WASM contract VM**. The escrow logic ships
as a WASM module; the Cosigner set executes it deterministically and controls the BTC
via threshold signatures, with a native on-chain timelock as a trust-free fallback.

### 5.1 Two layers

1. **Native Bitcoin layer (consensus-enforced).** Alice's BTC is locked into a Taproot
   **UTXO/VTXO** (on-chain UTXO, or off-chain VTXO that unilaterally exits to the same
   script) whose leaves are a multisig among the three signers — **User**,
   **Fiat Service**, **Cosigner**:
   - **Release leaf** — `MuSig2(Cosigner, Fiat Service)`, spending to the Fiat Service.
     The path the WASM contract authorizes after the naira payout.
   - **Cooperative-refund leaf** — `MuSig2(Cosigner, User)`, spending to the User, for an
     early unwind when the payout fails (before `T`).
   - **Timelock-refund leaf** — `User` alone after relative timelock `T` (`OP_CSV`).
     Consensus-enforced; needs no one else. Bounds the User's trust to "they can stall me
     for at most `T`," never "they can take my coins."
2. **WASM contract layer (executor-enforced).** A deterministic WASM module decides
   *whether*, *which leaf*, and *to whom* the escrow spends. The Cosigner runs it and
   only contributes its signature in accordance with the result — optionally as an
   internal `t-of-n` set.

### 5.2 The WASM escrow module

Conceptually the contract is a pure function:

```rust
// pseudo-interface of the WASM escrow module — deterministic, no I/O, no clock, no rng
struct Order { order_id, amount_btc, amount_ngn, recipient_hash, rate_quote, expiry }

fn evaluate(order: Order, msg: SignedSettlement, now: Timestamp) -> Decision {
    require(verify_rail_sig(msg));                 // input authenticity, checked in-VM
    require(msg.order_id == order.order_id);       // bound to this single-use order
    require(msg.amount_ngn == order.amount_ngn);   // exact amount
    require(msg.recipient_hash == order.recipient_hash);
    require(msg.status == Settled);
    require(now <= order.expiry);
    Decision::Release { to: SERVICE }              // anything failing require() ⇒ no release
}
```

- The contract is committed at funding time: `commitment = SHA256(bytecode || order)`,
  bound into the Taproot output (tapleaf / signing message). The Cosigner only acts on a
  contract+order whose commitment matches what Alice funded.
- `evaluate` is **pure**: no network, no self-clock (time is an input), no randomness.
  That is what makes the decision independently reproducible by any verifier.
- `Decision::Release` ⇒ the Cosigner co-signs the **release leaf** (with the Fiat
  Service) spending to the Service. `Decision::Refund` ⇒ the Cosigner co-signs the
  **cooperative-refund leaf** (with the User). Anything else ⇒ funds wait for the User's
  unilateral timelock refund (§7).

### 5.3 Why this isn't "just an oracle"

The discretionary step ("is this naira payment good?") is moved *into deterministic code
that everyone runs and can audit*, and the signing authority is split across three
signers (User / Service / Cosigner, the Cosigner optionally an internal threshold). The
only non-derivable fact — settlement — enters as a signed message the code verifies, so
trust is pinned to the rail's key, not to a signer's honesty.

### 5.4 Enhancement: verifiable execution / fraud proofs (v0.2)

Beyond threshold trust, the Cosigner (or its internal members) can publish the VM
execution trace so a single honest verifier can prove deviation (optimistic /
fraud-proof style), or attach a succinct proof of correct execution. This pushes the
model from "`t`-of-`n` honest" toward "1-of-`n` honest." Defer to v0.2.

---

## 6. Happy-Path Flow

```mermaid
sequenceDiagram
    participant Alice
    participant Service as Fiat Service (online)
    participant VM as Cosigner (runs contract VM)
    participant Bank as NGN Rail / PSP
    participant Emeka

    Alice->>Service: 1. Request quote (amount, Emeka bank details)
    Service->>Service: 2. Verify Emeka account (NIP name-enquiry), compute amount_ngn, rate_quote
    Service-->>Alice: 3. Quote + order_id + contract bytecode + committed terms
    Alice->>Alice: 4. Lock BTC to Taproot UTXO/VTXO (release = Cosigner+Service, refund = User after T)
    Alice-->>VM: 5. Fund + register order (commitment = H(bytecode || order))
    Service->>Bank: 6. Pay out amount_ngn to Emeka's account (NIP transfer)
    Bank-->>Emeka: 7. Naira credited
    Bank-->>Service: 8. Signed settlement message (payment_id, amount, recipient, status)
    Service->>VM: 9. Submit signed settlement as contract input
    VM->>VM: 10. Cosigner runs evaluate(order, msg, now) → Release
    VM->>Service: 11. Cosigner + Fiat Service co-sign the release leaf (MuSig2)
    VM-->>Service: 12. BTC released to Service (release-leaf spend confirms)
    Service-->>Alice: 13. Receipt: payout complete + execution result + txid
```

**Step notes**
- **(2) Account verification**: NIP name-enquiry so the payout can't silently go to the
  wrong person; the verified details are hashed into `recipient_hash` in the order.
- **(5) Funding** locks BTC to the Taproot output and registers the order with the
  Cosigner; the Cosigner only ever acts on the exact `commitment` Alice funded.
- **(6) Fiat-first**: the Service pays naira *before* the contract can release BTC — the
  intended risk ordering, and why the Service must be capitalized + online.
- **(8) Authenticated settlement**: the confirmation must be one the Service can't forge
  — a rail/PSP **public-key-signed** receipt, or one the **independent Cosigner** fetches
  itself (§4). A Service-relayed HMAC webhook alone is not enough.
- **(10–11) No discretion**: the Cosigner doesn't "decide," it *runs the contract*. It
  co-signs the release leaf with the Service only because `evaluate` returned `Release`;
  the Service cannot complete the spend alone.

---

## 7. Failure & Edge Cases

| Scenario | Handling |
|---|---|
| Naira payout fails at the bank | No `Settled` message exists, so `evaluate` never returns `Release`. Alice refunds via the timelock path after `T`, or all parties cooperate in an early unwind (below). |
| Payout succeeds but the Cosigner is unavailable | The release leaf needs the Cosigner's co-signature, so release waits until it returns. Run it HA (and optionally as an internal `t-of-n`). If permanently dead, the Service eats the loss (paid naira, can't release) → motivates Cosigner SLA / decentralization. |
| Alice never funds after quote | Quote expires (`rate_quote` expiry). No payout sent. No-op. |
| Quote rate moves before funding | Quote has short expiry; re-quote required. |
| Recipient account invalid / name mismatch | Caught at step (2). Payout never initiated. |
| Double-release / replay | `order_id` is single-use; the contract rejects a settlement whose `order_id` was already released. |
| Partial bank settlement | `evaluate` requires exact `amount_ngn`; mismatch ⇒ non-`Release` ⇒ refund path. |
| Service tries to claim without paying | No valid rail-signed `Settled` message ⇒ `verify_rail_sig`/match fails ⇒ `evaluate` ≠ `Release` ⇒ the Cosigner won't co-sign the release leaf ⇒ release impossible (the Service can't sign alone). |

**Cooperative early-refund path (recommended):** the WASM `evaluate` can also return
`Decision::Refund { to: Alice }` on a rail-signed *failure* message (or a Service+Alice
co-signed cancel), letting the **Cosigner co-sign the cooperative-refund leaf with the
User** before `T`. The timelock stays as the no-cooperation backstop, not the default.

---

## 8. Programmable Bitcoin Interface

**The interface is a WASM contract VM with multisig settlement over a Taproot
UTXO/VTXO.** Escrow logic ships as WASM (auditable, deterministic, language-agnostic —
Rust/AssemblyScript compile to it); the Cosigner runs it and co-signs the release /
cooperative-refund leaves (MuSig2, optionally with an internal FROST Cosigner); a native
timelock gives the User a consensus-enforced refund.

Why WASM-over-Bitcoin rather than the alternatives:
- **vs. pure on-chain script (Miniscript/Taproot only):** Bitcoin script can express the
  `threshold-release / timelock-refund` *shape*, but not "verify a rail-signed settlement
  message matches committed naira terms." Putting that predicate in WASM keeps it
  expressive and upgradeable while still anchoring custody in a Taproot output.
- **vs. trusted oracle + 2-of-2:** the WASM VM removes executor *discretion* — the
  decision is reproducible code, not a judgment call — and threshold signing removes the
  single-signer point of failure. (This is the core correction to the earlier draft.)
- **vs. DLC:** DLCs bake one oracle's attestation into the spend; good for simple
  outcomes but awkward for the multi-field, exact-match settlement check here, and still
  oracle-discretionary. WASM expresses the full predicate.
- **vs. Lightning/HTLC:** the HTLC secret can't represent "naira settled" without an
  oracle anyway, and escrow-style holds fit a contract-controlled output better.

**Implementation options for the VM + threshold layer** (pick during a spike): an
Arch-style WASM-on-Bitcoin network, a BitVM-style fraud-proof harness, or a purpose-built
Cosigner (optionally an internal FROST set) running a `wasmtime`/`wasmi` sandbox.
Selection criteria: determinism guarantees, Cosigner decentralization, and
verifiable-execution roadmap (§5.4).

---

## 9. Service Operations, Pricing & Hedging

> Interface draft: [`src/pricing/pricing-hedging.ts`](src/pricing/pricing-hedging.ts)
> specifies the engine described here (rate sourcing, signed quotes, hedging hooks,
> treasury, circuit breaker).

### 9.1 Rate sourcing (BTC/NGN)

The quote is built in two legs, because no single feed gives a trustworthy BTC/NGN:

- **BTC/USD** — take the **median of N reputable spot venues** (e.g. Coinbase, Kraken,
  Binance, plus a composite index). Reject outliers (> k·MAD from the median) and stale
  ticks (age > few seconds). This leg is liquid and easy to source honestly.
- **USD/NGN** — the hard leg. Nigeria has a wide gap between the **official / NAFEM
  window** rate and the **parallel** rate, and naira is capital-controlled. Price off the
  rate at which the Service can *actually* source or already holds NGN — i.e. its real
  liquidity venues (licensed FX partner, OTC desks, regulated P2P), **not** a headline
  rate it can't transact at. Equivalently, source **BTC/NGN directly** from those local
  venues.
- **Mid** = `BTC/USD × USD/NGN` (or the direct BTC/NGN mid).
- **Quote** = mid adjusted by the spread (§9.5), emitted as a **short-lived signed quote
  token** `{quote_id, btc_ngn, amount_ngn, quoted_at, expires_at}` with `expires_at` ~30–
  120 s out. This signed quote becomes the order's `rate_quote` (§5.2) and binds the rate
  the contract will hold the Service to.

### 9.2 Where the price risk actually is

The exposure window is **from order funding (rate locked, NGN obligation fixed) until the
Service has liquidated the claimed BTC back to NGN** — not the quote→funding gap, which
short quote validity handles by forcing a re-quote.

In that window the Service has paid out `Y` NGN and is owed `X` BTC, so it is **long
`X` BTC**: if BTC/NGN falls before it sells, the recovered NGN < the `Y` it paid → loss.
(The earlier draft said "short" — that was backwards.) The hedge must therefore be a
**short** of size `X`.

### 9.3 Hedging the window

- **Delta-neutral short.** At the moment the quote is locked / the order is funded, open
  an offsetting **short BTC** position of size `X` on a derivatives venue (perp or dated
  future). Close it when the claimed BTC is sold to refill the NGN float. Spot moves on
  the long inventory and the short cancel; the cost is funding rate + fees, which is
  priced into the spread. This is the primary hedge.
- **Stablecoin fast-liquidation.** On release, convert `X` BTC → USDT immediately to
  collapse the BTC-price window to seconds; the residual is then only USD/NGN. Pairs well
  with (and shrinks the size/duration of) the delta-neutral short.
- **NGN / FX leg.** USD/NGN is the residual risk and is genuinely hard to hedge —
  deliverable forwards are restricted and **NDF** liquidity is thin at retail size. So the
  practical controls are: hold a working **NGN float** (no per-tx FX conversion), rebalance
  it periodically via the OTC/FX partner, bake an **FX buffer** into the spread, keep quote
  validity short, and use USD/NGN **NDFs where available** for the aggregate position.
- **Exposure caps + circuit breaker.** Cap total open *un-hedged* BTC delta and per-order
  size; **halt quoting** if the price sources disagree beyond a threshold, a feed goes
  stale, or the hedge venue / PSP is unavailable. Never quote a rate you can't both source
  NGN at and hedge.

### 9.4 Treasury & float

- **NGN float** sized to `throughput × (settlement + release lag)` plus a safety buffer,
  so payouts never block on liquidity.
- **BTC/USDT working balance** for hedge margin and fast liquidation.
- **Automated rebalancing** between NGN, USDT, and hedge-venue margin; alerting on float
  drawdown.

### 9.5 Spread composition

The quoted spread over mid must cover, at minimum:

```
spread ≈ network/withdrawal fees
       + PSP payout fee
       + expected hedge cost   (funding rate × expected window)
       + volatility buffer     (σ-scaled, sized to the worst-case window, incl. timelock T)
       + margin
```

The **volatility buffer** is the key safety term: it must cover an adverse BTC move over
the *worst-case* window — i.e. an order that ends up taking the full refund-timelock `T`
to resolve — so a slow/failed order can't turn into a loss even before the hedge.

### 9.6 Liveness & keys

- **Always-online**: Service + Cosigner + pricing/hedging engine are HA (redundant
  signers, watchtower, hot NGN float, redundant price feeds).
- **Watchtower**: monitor for refund-timelock races; ensure the release spend lands
  promptly after the contract returns `Release` and well before `T`.
- **Key management**: each signer (User, Service, Cosigner) holds its key in an HSM; if
  the Cosigner is an internal `t-of-n`, its FROST shares are split across independent
  nodes. Signed contract-execution records retained for audit.

---

## 10. Compliance (Nigeria)

Real and load-bearing for this product:
- **KYC/AML**: Sender and recipient identity/verification, sanctions screening,
  transaction limits, source-of-funds for larger amounts.
- **CBN regulatory posture** toward crypto and VASPs evolves frequently — confirm current
  licensing requirements (PSP / IMTO / VASP) and bank-partner appetite before launch. The
  naira payout leg almost certainly requires a licensed local partner / PSP.
- **Travel rule** considerations on the BTC side.
- **Record-keeping**: the rail-signed settlement messages + signed contract-execution
  records double as an audit trail.

> ⚠️ This section needs review by counsel with Nigerian fintech expertise. Treat the
> bank/PSP relationship and licensing as a hard launch dependency, not an afterthought.

---

## 11. Security Considerations

- **Single-signer compromise**: no one signer can move funds. Release needs Cosigner +
  Fiat Service; a compromised Service can't self-release (needs the Cosigner, which signs
  only on a deterministic `Release`), and a compromised Cosigner can't release to anyone
  but the Service (the leaf pays the Service) nor forge `Release` from honest inputs. The
  residual threat is **Cosigner + Service collusion** → keep the Cosigner independent
  and optionally an internal `t-of-n`; add fraud proofs (§5.4).
- **Rail signing-key compromise**: a forged settlement message would pass
  `verify_rail_sig`. Mitigate with multi-rail confirmation for high value, key rotation,
  and anomaly limits.
- **Malicious/buggy contract bytecode**: Alice must inspect the committed bytecode before
  funding; the Cosigner should refuse commitments whose bytecode isn't from an audited
  allowlist (or accept general bytecode only with Alice's explicit informed consent).
- **Recipient substitution**: bind verified bank details into `recipient_hash`; the
  contract checks it against the settlement message.
- **Replay / double-spend of order**: single-use `order_id`; contract rejects a re-used
  one.
- **Refund/release race**: ensure `T` ≫ expected settlement + execution latency so the
  honest release wins; watchtower alerts on contention.
- **Rate-quote manipulation**: signed, short-lived quotes.
- **Refund safety**: Alice's timelock refund is consensus-enforced and needs no Cosigner
  or Service cooperation.

---

## 12. Open Questions

1. Cosigner: who runs it; is it internally `t-of-n`; how independent from the Service?
   Same org as the Service is the weak case — keep it independent/diverse.
2. Settlement authenticity (the fiat-leg linchpin): which NGN rail/PSP, and can it provide
   a **public-key-signed** receipt — versus only an HMAC webhook to the Service, which the
   Service could forge? If not, does the **independent Cosigner** get its own rail/NIBSS
   access to confirm the credit on the receiving side (§4)?
3. VM implementation: Arch-style network vs. BitVM-style fraud proofs vs. bespoke
   FROST + `wasmtime` set (§8).
4. Verifiable execution / fraud proofs (§5.4) — v0.1 threshold-only, or sooner?
5. Refund timelock `T` value, given bank settlement SLAs and dispute windows.
6. How is the BTC/NGN rate sourced and how is price risk hedged?
7. Contract bytecode governance: fixed audited template, or general programmability with
   per-order consent?

---

## 13. Roadmap

- **v0.1** — Single-hop BTC→NGN; WASM escrow on a Taproot UTXO/VTXO; three-signer
  multisig (User / Service / Cosigner), Cosigner optionally an internal FROST set; fixed
  audited contract template; cooperative + timelock refund. Internal testnet + sandbox
  rail.
- **v0.2** — Verifiable execution / fraud proofs (toward 1-of-`n` honest); decentralized
  / internally-threshold Cosigner; multi-rail settlement confirmation; hedging.
- **v0.3** — Additional fiat corridors; reverse direction (NGN→BTC); richer contract
  templates.
