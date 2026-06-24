# Open Issues

Architectural and economic issues surfaced in design review. Numbered for stable
cross-reference from `DESIGN.md` and the satellite docs. Severity: High = decide before
build; Medium = decide before launch; Low = track.

---

## #1 - "Not an oracle" is overstated; determinism secures the predicate, not the fact
**Severity: High. Status: Open (framing).**

In the realistic Cosigner-fetch model (`DESIGN.md §4`, `docs/contract-evaluation.md §3.1`)
the decisive fact - *did the naira settle* - is produced by the Cosigner's own network
query and signed by the Cosigner's own key. That step is **not reproducible** by third
parties and **is** a trusted attestation. WASM determinism only secures the *predicate*
(amount/recipient/status comparison), not the settlement *fact*. The docs should keep
saying this plainly and not lean on "anyone can re-derive the result" for the part that
actually matters.

**Action:** keep the honest caveat prominent; don't claim trustlessness the fiat leg can't
have.

## #2 - Does the WASM VM earn its complexity over a multisig + signing policy?
**Severity: High. Status: Open (architecture decision).**

Given #1, "deterministic WASM run by the Cosigner" is functionally close to "the Cosigner's
documented signing policy: verify amount/recipient/status, then co-sign." A 2-of-3 Taproot
multisig + an audited off-chain policy may deliver the same security with far less
complexity than a WASM VM + (Arch/BitVM) fraud-proof infrastructure (`DESIGN.md §5, §8`).
The reproducibility / 1-of-n payoff of the VM is undercut by the non-reproducible oracle
input.

**Action:** justify the VM against a "multisig + policy" baseline, or scope it down. This
decision shapes the whole architecture - resolve early.

## #3 - Free option: the Service can decline to pay after Alice funds
**Severity: High. Status: Open (economic).**

Nothing obligates the Service to pay after Alice funds. If BTC moves against it post-
funding, it can simply not pay and let Alice hit the timelock refund - Alice eats the
lockup (`T` = 24-48h) and opportunity cost; the Service walks risk-free. The "Service eats
the loss" reasoning only applies *after* it has paid naira.

**Options:** require a **Service bond** slashable on no-show; or have the Service commit/
escrow first; or shorten `T` with a fast cooperative-abort default. Pairs with hedge timing
(hedge at payout, not funding - already reflected in `docs/pricing-hedging.md §2-§3`).

## #4 - Asymmetric finality: irreversible BTC vs. clawback-able naira
**Severity: High. Status: Open (settlement risk).**

The design treats `status == Settled` as final. But a naira credit can be frozen/recalled
for AML or fraud *after* the PSP reports settled, and "settled" may mean "sent," not
"irrevocably credited." Once BTC is released it is gone - a later fiat reversal loses the
Service **both** legs.

**Action:** define a fiat-clawback/finality window that must elapse before BTC release, and
ensure it sits inside `T`. Distinguish "sent" vs "irrevocably credited" in the settlement
status.

## #5 - VTXO option under-specified without an operator
**Severity: Medium. Status: Open.**

The docs offer "UTXO/VTXO" interchangeably, but a VTXO (Ark) needs an always-online
operator and shared-output/round mechanics - and the ASP actor was removed. How the VTXO
interacts with the timelock refund and the three-signer leaves is unspecified.

**Action:** either re-introduce an explicit operator and specify the interaction, or drop
VTXO for v0.1 and ship plain on-chain UTXOs.

## #6 - `recipient_hash` was brute-forceable
**Severity: Low. Status: Mostly addressed.**

A bare `SHA256(bank_code || account_number || name)` is low-entropy (10-digit NUBAN + ~30
banks + a guessable name ≈ 10¹¹ preimages); a public commitment would leak the recipient.
Changed to a **salted HMAC** (`docs/contract-evaluation.md §1`, `docs/glossary.md`).

**Remaining:** specify salt generation, distribution (Alice/Service/Cosigner), and storage;
confirm it is never committed in cleartext.

## #7 - In-VM clock is untrusted
**Severity: Medium. Status: Open.**

`evaluate` takes `now` as a host-supplied input, so the `expiry` check is advisory; only the
refund leaf's `OP_CSV` is consensus-enforced time. A buggy/malicious Cosigner could act on a
skewed clock, and there is a release/refund race at the `T` boundary.

**Action:** keep `T` ≫ settlement + execution latency; consider anchoring `now` to a
block-height/median-time-past input; document `expiry` as a Cosigner-honesty assumption.

## #8 - Order/bytecode commitment binding into Taproot is hand-waved
**Severity: Medium. Status: Open.**

`commitment = SHA256(bytecode || order)` is said to be "bound into the Taproot output
(tapleaf / signing message)," but committing arbitrary data into an output that is also a
functional multisig is non-trivial.

**Action:** specify the concrete scheme (dedicated commitment tapleaf, key tweak, or
annotated unspendable leaf) and how the Cosigner checks it.

## #9 - On-chain fees / RBF-CPFP / dust unspecified
**Severity: Medium. Status: Open.**

No treatment of who pays on-chain fees for the release/refund spends, fee-bumping (RBF/CPFP)
during the timelock race, or dust limits. Fee strategy is exactly what decides the
release/refund race (#7).

## #10 - `amount_ngn` exact-match: gross vs. net
**Severity: Low. Status: Open.**

PSP fees/rounding can make the credited amount differ from the quoted `amount_ngn`. Define
whether the match is against the debited or credited amount, and any allowed tolerance.

## #11 - Missing: threat model + contract-test/verification plan
**Severity: Medium. Status: Open.**

No systematic per-actor adversary table, and no testing/formal-verification plan for the
trust-critical `evaluate` module. Add both before build; `evaluate` should have property
tests and ideally a spec-level proof of its invariants.
