# PSP Payments

A Bitcoin → fiat payout service. A BTC holder pays a local recipient in their domestic
currency (naira at launch) to a bank account. BTC is locked in a programmable **WASM
escrow contract** and released to the service **only after** the fiat payout is provably
settled; otherwise the sender reclaims it via a self-custodial timelock.

## How it works

Alice locks BTC into a Taproot **UTXO/VTXO** (on-chain UTXO, or off-chain VTXO that exits
to the same script) governed by a deterministic **WASM escrow contract**. The escrow is a
multisig among **three signers - the User (Alice), the Fiat Service, and the Cosigner** -
with three spend paths: a **release leaf** (`Cosigner + Service` → Service), a
**cooperative-refund leaf** (`Cosigner + User` → User), and a **timelock-refund leaf**
(User alone after `T`). The Service pays the recipient in naira *first*, gets a
*rail-signed* settlement message (`payment_id`), and submits it to the contract. The
**Cosigner** *runs the contract VM*: it deterministically evaluates the WASM against the
order's committed terms and, on `Release`, co-signs the release leaf with the Service so
the BTC moves to the Service. So the Service can never take the BTC without a real,
rail-signed payout (it can't sign alone), and Alice can never lose the BTC without being
paid out - and if anything stalls, her timelock refund needs no one's cooperation.

## Documents

- [`DESIGN.md`](./DESIGN.md) - full architecture, trust model, escrow contract, flows.
- [`docs/order-lifecycle.md`](./docs/order-lifecycle.md) - order/escrow state machine.
- [`docs/contract-evaluation.md`](./docs/contract-evaluation.md) - the `evaluate` predicate, signed-settlement input, and how `Release` becomes a Bitcoin spend.
- [`docs/pricing-hedging.md`](./docs/pricing-hedging.md) - rate sourcing, hedging, treasury, spread (design); interface in [`src/pricing/pricing-hedging.ts`](./src/pricing/pricing-hedging.ts).
- [`docs/glossary.md`](./docs/glossary.md) - WASM VM / Taproot / FROST / NIP terminology.
- [`docs/compliance.md`](./docs/compliance.md) - Nigerian regulatory landscape, licensing paths, AML/data, and grey areas.
- [`docs/open-questions.md`](./docs/open-questions.md) - design decisions still to be made.
- [`ISSUES.md`](./ISSUES.md) - open architectural/economic issues from design review.
- [`ROADMAP.md`](./ROADMAP.md) - v0.1 to v0.3 plan.

## Trust model in one line

The **Cosigner is not a trusted oracle** - it runs deterministic WASM whose output anyone
can re-derive, and merely co-signs a spend the code authorizes. Authority is split across
three signers (User / Service / Cosigner); release needs Cosigner + Service, and the User
keeps a unilateral timelock refund. Trust reduces to VM determinism + no Cosigner-Service
collusion + the rail's signing key. See [`DESIGN.md §4`](./DESIGN.md#4-trust-model).

## Status

Draft / pre-implementation. Hard launch dependencies: a licensed NGN payout rail/PSP that
can **sign** settlement messages, and a Nigerian fintech compliance review (see
[`DESIGN.md §10`](./DESIGN.md#10-compliance-nigeria)).
