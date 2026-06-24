# PSP Payments - Design

**Status:** Draft v0.1

**Date:** 2026-06-24

---

## 1. Summary

A service that lets a Bitcoin holder (Alice) pay a Nigerian recipient (Emeka) in naira
to a local bank account. Alice locks BTC into a programmable **WASM escrow contract**
that controls a Bitcoin **UTXO/VTXO** - an on-chain UTXO, or an off-chain VTXO (virtual
UTXO) that unilaterally exits to the same script, keeping per-payment fees low. The
**Fiat Service** pays Emeka in naira first - through its **payout PSP** - which yields a
`payment_id`; an **authenticated settlement confirmation that the Service cannot forge**
is then fed to the contract (a rail/PSP *public-key-signed* receipt, or one the
independent Cosigner fetches and verifies itself - see §4, since the PSP is the Service's
own provider). The **Cosigner** *runs the contract VM*: it deterministically executes
the WASM escrow logic, which checks that confirmation against the order's committed
terms and, if they match, authorizes release of the BTC to the Service. If the fiat leg
never completes, Alice reclaims her BTC via a native, consensus-enforced timelock
refund.

**Custody.** This is an **escrow** model, not "non-custodial." While locked, the BTC is
controlled by a deterministic contract over a **three-signer multisig** (User /
Fiat Service / Cosigner) - not by the Service directly, and not by any single party.
Alice's protection is that (a) the release logic is reproducible code she can audit
before funding, and (b) she retains a **self-custodial timelock refund** that needs no
Cosigner or Service cooperation. So custody during the lock window is shared/escrowed;
the sender keeps a unilateral exit.

**On the Cosigner.** It is **not a trusted oracle exercising judgment**: it runs
deterministic contract code whose output anyone can re-derive, and signing is split across
three parties (User / Service / Cosigner). The full trust argument is in §4.

---

## 2. Goals / Non-Goals

### Goals
- Send value from a BTC wallet → Nigerian bank account (naira) in one user action.
- **Fiat-first settlement**: BTC is only released after the naira payment is provably
  done, so the Service is never out-of-pocket and Alice's BTC is never released
  without payout.
- Minimize on-chain footprint and fees (funds held as a UTXO or off-chain VTXO; one
  funding + one settlement spend per order, no per-step on-chain transactions).
- Provide a **refund path** for Alice if payout fails or times out - no funds are
  permanently stuck, and the refund needs no Cosigner or Service cooperation.
- Keep the Service trust-minimized: it cannot take Alice's BTC without an authenticated
  naira settlement that the deterministic escrow contract accepts.

### Non-Goals (v0.1)
- Naira → BTC (the reverse direction). Designed for later.
- Recipient touching Bitcoin. Emeka receives plain naira to a bank account; he never
  holds a key or an output.
- Fully trustless fiat verification. Whether the naira arrived is an off-chain fact; it
  enters as an authenticated confirmation the Service cannot forge (a rail public-key-
  signed receipt, or one the independent Cosigner fetches itself - §4). Residual trust
  sits with that confirmation's signer and data feed; the VM's determinism secures the
  *predicate*, not the settlement *fact* (see ISSUES.md #1). We minimize, not eliminate.
- Multi-currency. Naira only at launch.

---

## 3. Actors

| Actor | Holds | Role |
|---|---|---|
| **Alice** | BTC wallet | Sender. Locks BTC into the escrow contract; keeps a self-custodial timelock refund. |
| **Emeka** | Nigerian bank account (naira) | Recipient. Receives naira. Never touches BTC. |
| **Fiat Service** | Naira liquidity (NGN float), always online | Verifies Emeka's bank details, pays out naira, then submits the signed settlement to the contract to claim BTC. |
| **Cosigner (contract executor)** | A signing key (optionally an internal `t-of-n` set) + the WASM contract VM | **Runs** the deterministic escrow contract: executes the WASM, which verifies the settlement message against committed terms. On `Release` it co-signs the release leaf (with the Fiat Service); on `Refund` it co-signs the cooperative-refund leaf (with the User). Not a discretionary oracle. |
| **Payout PSP / rail** | Naira settlement; ideally a signing key | The licensed provider the **Service** uses to credit Emeka; returns `payment_id` + a payout receipt. The fiat-leg authenticity anchor is an authenticated settlement confirmation the **Service cannot forge** - ideally a rail/PSP **public-key-signed** receipt the contract verifies in-VM, otherwise one the independent Cosigner fetches/verifies via its **own** rail/NIBSS access (§4). A Service-relayed HMAC webhook alone is *not* sufficient. |

**Escrow signers.** The escrow UTXO/VTXO is a Taproot multisig among three keys - the
**User (Alice)**, the **Fiat Service**, and the **Cosigner** - combined differently per
spend path (§5.1). No single key can move the funds.

---

## 4. Trust Model

The Cosigner is **not** a trusted oracle that decides "did the naira arrive." It runs a
deterministic WASM contract whose output is a pure function of its inputs. The security
argument splits into three checkable parts:

- **VM determinism.** Given the same contract bytecode and the same inputs, any party
  re-running the VM produces the same release/refund decision - there is no discretion to
  abuse. (Caveat: this secures the *predicate*; in the Cosigner-fetch model the settlement
  *fact* still rests on one signed attestation - ISSUES.md #1.)
- **Authority is split across three named signers, not one party.** The escrow
  UTXO/VTXO is a Taproot multisig among the **User (Alice)**, the **Fiat Service**, and
  the **Cosigner**, combined per spend path (§5.1):
  - *Release* (BTC → Service) needs **Cosigner + Fiat Service**. The Cosigner adds its
    signature only when the deterministic WASM returns `Release` *and* the spend pays
    the Service - so the Service cannot self-release, and the Cosigner cannot release to
    anyone but the Service.
  - *Refund* (BTC → User) is the **User alone** after timelock `T`, or **Cosigner + User**
    cooperatively before `T`. The User's exit never depends on the Service.

  The Cosigner role MAY itself be run as an internal `t-of-n` set (FROST) so no single
  node embodies it - recommended for decentralization, but secondary to the three-signer
  split above.
- **Input authenticity (and who the PSP really is).** The one thing the VM cannot derive
  itself is whether Emeka was credited. Note the PSP that moves the naira is the
  **Service's own provider**, so its confirmation is *not* a neutral oracle - and most
  PSPs today return an API response / webhook authenticated with an **HMAC shared secret
  the Service holds**, which the Service could forge. So the requirement is an
  authenticated confirmation the **Service cannot forge**, via one of:
  - a **public-key-signed** settlement receipt from the rail/PSP (or NIBSS / the
    receiving bank), verified in-VM - ideal, but needs rail support; or
  - the **independent Cosigner** querying the rail/PSP/NIBSS with its **own** credentials,
    verifying the credit against committed terms, and signing that result - the practical
    fallback, and still deterministic (it checks an authoritative record, it does not
    exercise discretion).

  Either way, residual trust is the *authoritative settlement source* plus whoever holds
  the verifying key - never the Service's own say-so. Require multiple independent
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
  `payment_id` to look up - never the proof of settlement itself.

Bounded downsides:
- **Alice**: worst case her BTC is locked until the **native timelock refund** `T`, then
  she reclaims it on-chain *without needing the VM or any executor* - her exit does not
  depend on contract or executor liveness.
- **Service**: pays naira first; once a valid rail-signed settlement exists, the contract
  will release the BTC. Residual exposure is BTC price volatility between lock and
  release (§9, hedging) - not counterparty discretion.

> The weak case remains the Cosigner being the *same entity* as the Service. Keep the
> Cosigner operationally independent (and optionally an internal `t-of-n` set) so
> collusion, not one party's say-so, is the bar for theft.

---

## 5. The Escrow Contract

The "programmable bitcoin interface" is a **WASM contract VM**. The escrow logic ships
as a WASM module; the Cosigner runs it deterministically and co-signs the appropriate
spend path of a three-signer Taproot multisig (User / Service / Cosigner), with a native
on-chain timelock as a trust-free fallback for the User.

### 5.1 Two layers

1. **Native Bitcoin layer (consensus-enforced).** Alice's BTC is locked into a Taproot
   **UTXO/VTXO** (on-chain UTXO, or off-chain VTXO that unilaterally exits to the same
   script) whose leaves are a multisig among the three signers - **User**,
   **Fiat Service**, **Cosigner**:
   - **Release leaf** - `MuSig2(Cosigner, Fiat Service)`, spending to the Fiat Service.
     The path the WASM contract authorizes after the naira payout.
   - **Cooperative-refund leaf** - `MuSig2(Cosigner, User)`, spending to the User, for an
     early unwind when the payout fails (before `T`).
   - **Timelock-refund leaf** - `User` alone after relative timelock `T` (`OP_CSV`).
     Consensus-enforced; needs no one else. Bounds the User's trust to "they can stall me
     for at most `T`," never "they can take my coins."
2. **WASM contract layer (executor-enforced).** A deterministic WASM module decides
   *whether*, *which leaf*, and *to whom* the escrow spends. The Cosigner runs it and
   only contributes its signature in accordance with the result - optionally as an
   internal `t-of-n` set.

### 5.2 The WASM escrow module

The escrow logic is a **pure function** `evaluate(order, settlement, now) → Decision` - no
network, no self-clock (time is an input), no randomness - so the decision is independently
reproducible. It verifies the authenticated settlement and checks it against the order's
committed terms (amount, recipient, status, expiry). The full predicate, the
settlement-message format, and how a `Release` becomes a Bitcoin spend are specified in
[`docs/contract-evaluation.md`](docs/contract-evaluation.md).

- The contract is committed at funding time: `commitment = SHA256(bytecode || order)`,
  bound into the Taproot output. The Cosigner only acts on a contract+order whose
  commitment matches what Alice funded.
- `Decision::Release` ⇒ the Cosigner co-signs the **release leaf** (with the Fiat
  Service) spending to the Service. `Decision::Refund` ⇒ the Cosigner co-signs the
  **cooperative-refund leaf** (with the User). Anything else ⇒ funds wait for the User's
  unilateral timelock refund.

### 5.3 Why this isn't "just an oracle"

The discretionary step ("is this naira payment good?") is moved *into deterministic code
that everyone runs and can audit*, and the signing authority is split across three
signers (User / Service / Cosigner, the Cosigner optionally an internal threshold). The
only non-derivable fact - settlement - enters as a signed message the code verifies, so
trust is pinned to the rail's key, not to a signer's honesty.

**Honest caveat.** When the PSP can't public-key-sign and the Cosigner fetches/attests the
settlement itself (§4, the common case), that attestation is a single, non-reproducible
signed claim - so for the *fact* of settlement this still behaves like a trusted oracle;
determinism only secures the surrounding predicate. Whether the WASM VM earns its
complexity over a plain multisig + signing policy is tracked in ISSUES.md #1-#2.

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
    Bank-->>Service: 8. payment_id + receipt (HMAC/API, not trusted as proof)
    Service->>VM: 9. Submit payment_id (encrypted to Cosigner)
    VM->>Bank: 10. Cosigner queries the PSP itself (own credentials): status, amount, recipient
    VM->>VM: 11. Cosigner signs confirmation; evaluate(order, msg, now) -> Release
    VM->>Service: 12. Cosigner + Fiat Service co-sign the release leaf (MuSig2)
    VM-->>Service: 13. BTC released to Service (release-leaf spend confirms)
    Service-->>Alice: 14. Receipt: payout complete + execution result + txid
```

**Step notes**
- **(2) Account verification**: NIP name-enquiry so the payout can't silently go to the
  wrong person; the verified details are salted-hashed into `recipient_hash` in the order.
- **(5) Funding** locks BTC to the Taproot output and registers the order with the
  Cosigner; the Cosigner only ever acts on the exact `commitment` Alice funded.
- **(6) Fiat-first**: the Service pays naira *before* the contract can release BTC, which
  is why the Service must be capitalized and online.
- **(8-11) Authenticated settlement (Cosigner-fetch model)**: the Service forwards only
  the `payment_id`; the **Cosigner** queries the PSP itself and signs the confirmation
  `evaluate` checks. A Service-relayed receipt is never trusted as proof. If the PSP can
  public-key-sign receipts, steps 10-11 collapse to an in-VM signature check (§4).
- **(12-13) No discretion**: the Cosigner co-signs the release leaf with the Service only
  because `evaluate` returned `Release`; the Service cannot complete the spend alone.

---

## 7. Failure & Edge Cases

The full failure/edge-case table and the cooperative early-refund path live in
[`docs/order-lifecycle.md`](docs/order-lifecycle.md#failure--edge-cases). In short: if the
payout never settles, `evaluate` never returns `Release` and Alice reclaims her BTC via
the timelock refund (`T`), or all three parties cooperate in an early unwind. One known
asymmetry, that the Service can decline to pay after Alice funds, is tracked as
ISSUES.md #3.

---

## 8. Programmable Bitcoin Interface

**The interface is a WASM contract VM with multisig settlement over a Taproot
UTXO/VTXO.** Escrow logic ships as WASM (auditable, deterministic, language-agnostic -
Rust/AssemblyScript compile to it); the Cosigner runs it and co-signs the release /
cooperative-refund leaves (MuSig2, optionally with an internal FROST Cosigner); a native
timelock gives the User a consensus-enforced refund.

Why WASM-over-Bitcoin rather than the alternatives:
- **vs. pure on-chain script (Miniscript/Taproot only):** Bitcoin script can express the
  `threshold-release / timelock-refund` *shape*, but not "verify a rail-signed settlement
  message matches committed naira terms." Putting that predicate in WASM keeps it
  expressive and upgradeable while still anchoring custody in a Taproot output.
- **vs. trusted oracle + 2-of-2:** the WASM VM removes executor *discretion* - the
  decision is reproducible code, not a judgment call - and threshold signing removes the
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

- **Rate sourcing**: BTC/NGN = median-of-venues BTC/USD times the USD/NGN rate the Service
  can actually source naira at (the official-vs-parallel gap matters). Quotes are signed
  and short-lived; the quote becomes the order's `rate_quote`.
- **Price risk**: the Service is **long BTC** from payout until it liquidates the claimed
  BTC, so it opens an offsetting **short** of the same size at payout (perp/future), often
  with immediate BTC->USDT liquidation. USD/NGN is the hard residual leg (thin NDF
  liquidity), managed via NGN float and a spread buffer.
- **Spread** covers fees + hedge cost + a volatility buffer sized to the worst-case window
  (incl. timelock `T`) + margin.
- **Treasury**: pre-funded NGN float + BTC/USDT working balance + automated rebalancing.
- **Liveness and keys**: Service + Cosigner + pricing engine run HA; a circuit breaker
  halts quoting on feed disagreement/staleness or venue/PSP outage; each signer's key sits
  in an HSM (Cosigner optionally an internal `t-of-n`); a watchtower guards the
  refund-timelock race.

---

## 10. Compliance (Nigeria)

Real and load-bearing for this product:
- **KYC/AML**: Sender and recipient identity/verification, sanctions screening,
  transaction limits, source-of-funds for larger amounts.
- **CBN regulatory posture** toward crypto and VASPs evolves frequently - confirm current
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
- **Recipient substitution**: bind verified bank details into `recipient_hash` (a salted
  HMAC, not bare SHA256, or it is brute-forceable - ISSUES.md #6); the contract checks it
  against the settlement message.
- **Replay / double-spend of order**: single-use `order_id`; contract rejects a re-used
  one.
- **Refund/release race**: ensure `T` ≫ expected settlement + execution latency so the
  honest release wins; watchtower alerts on contention.
- **In-VM clock is untrusted**: `now` is host-supplied, so `evaluate`'s `expiry` check is
  advisory; only the refund leaf's `OP_CSV` is consensus-enforced time. Treat `expiry` as
  a Cosigner-honesty assumption (ISSUES.md #7).
- **Rate-quote manipulation**: signed, short-lived quotes.
- **Refund safety**: Alice's timelock refund is consensus-enforced and needs no Cosigner
  or Service cooperation.

---

## 12. Open Questions

1. Cosigner: who runs it; is it internally `t-of-n`; how independent from the Service?
   Same org as the Service is the weak case - keep it independent/diverse.
2. Settlement authenticity (the fiat-leg linchpin): which NGN rail/PSP, and can it provide
   a **public-key-signed** receipt - versus only an HMAC webhook to the Service, which the
   Service could forge? If not, does the **independent Cosigner** get its own rail/NIBSS
   access to confirm the credit on the receiving side (§4)?
3. VM implementation: Arch-style network vs. BitVM-style fraud proofs vs. bespoke
   FROST + `wasmtime` set (§8).
4. Verifiable execution / fraud proofs (§5.4) - v0.1 threshold-only, or sooner?
5. Refund timelock `T` value, given bank settlement SLAs and dispute windows.
6. How is the BTC/NGN rate sourced and how is price risk hedged?
7. Contract bytecode governance: fixed audited template, or general programmability with
   per-order consent?

---

## 13. Roadmap

- **v0.1** - Single-hop BTC→NGN; WASM escrow on a Taproot UTXO/VTXO; three-signer
  multisig (User / Service / Cosigner), Cosigner optionally an internal FROST set; fixed
  audited contract template; cooperative + timelock refund. Internal testnet + sandbox
  rail.
- **v0.2** - Verifiable execution / fraud proofs (toward 1-of-`n` honest); decentralized
  / internally-threshold Cosigner; multi-rail settlement confirmation; hedging.
- **v0.3** - Additional fiat corridors; reverse direction (NGN→BTC); richer contract
  templates.
