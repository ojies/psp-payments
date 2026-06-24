# Contract Evaluation Spec

The Cosigner does **not** attest; it **runs the WASM escrow contract**. This document
specifies the order commitment, the deterministic `evaluate` predicate the contract
runs, the authenticated settlement input it consumes, and how the signers turn a
`Release` decision into a Bitcoin spend. See [`DESIGN.md §4-5`](../DESIGN.md#4-trust-model).

## 1. Order commitment

When Alice funds the escrow, both the **contract bytecode** and the **order terms** are
committed, so the Cosigner can only ever act on exactly what Alice agreed to:

```jsonc
{
  "order_id":       "uuid-v4, single use",
  "amount_btc":     "satoshis locked in the Taproot UTXO/VTXO",
  "amount_ngn":     "exact naira to be paid out",
  "recipient_hash": "HMAC-SHA256(salt, bank_code || account_number || normalize(account_name))",
  "rate_quote":     { "btc_ngn": 0, "quoted_at": "ISO-8601", "expires_at": "ISO-8601" },
  "output_ref":     "Taproot UTXO/VTXO outpoint holding the BTC",
  "expiry":         "deadline after which evaluate() rejects (≤ refund timelock T)"
}
```

`commitment = SHA256(contract_bytecode || canonical_json(order))`, bound into the
Taproot UTXO/VTXO (tapleaf / signing message). The Cosigner refuses to run any
contract+order whose recomputed `commitment` doesn't match the funded output.

> `recipient_hash` is an **HMAC under a per-order secret `salt`** (shared only among
> Alice, the Service, and the Cosigner - never published). A bare `SHA256` of bank details
> is brute-forceable (10-digit NUBAN + ~30 banks + a guessable name ≈ 10¹¹ preimages), so
> a public commitment would leak the recipient; the salt closes that. The Cosigner uses
> the salt to recompute the hash from the account the PSP actually credited. (ISSUES.md #6.)

## 2. The `evaluate` predicate (deterministic, in-VM)

This is the entire decision. It is pure: no network, no self-clock (time is an input),
no randomness - so any verifier re-running it reaches the same result.

```rust
fn evaluate(order: Order, msg: SignedSettlement, now: Timestamp) -> Decision {
    require(verify_rail_sig(msg, RAIL_PUBKEY));     // 1. input authenticity
    require(!already_released(order.order_id));      // 2. replay guard (single-use)
    require(msg.order_id      == order.order_id);    // 3. bound to this order
    require(msg.amount_ngn    == order.amount_ngn);  // 4. exact amount
    require(msg.recipient_hash == order.recipient_hash); // 5. correct recipient
    require(msg.status == Status::Settled);          // 6. terminal success, not pending
    require(now <= order.expiry);                    // 7. within validity window

    Decision::Release { to: SERVICE }
    // A rail-signed Status::Failed (or a Service+Alice co-signed cancel) instead yields
    // Decision::Refund { to: ALICE } - the cooperative early-unwind branch.
}
```

Any failed `require` ⇒ no `Release` ⇒ the Cosigner won't co-sign the release leaf ⇒ the
BTC stays locked until Alice's timelock refund. There is no path to release without an
authenticated `Settled` message matching all committed fields.

> **Clock caveat (#7).** `now` (require #7) is supplied by whoever runs the VM - the
> Cosigner - so the `expiry` check is *advisory*, not consensus-enforced. Only the refund
> leaf's `OP_CSV` is trustless time. Keep `T` ≫ settlement + execution latency and treat
> `expiry` as a Cosigner-honesty assumption (ISSUES.md #7).

## 3. The authenticated settlement message (the input)

The settlement fact must be authenticated by a key the **Service does not control** -
verified in-VM at `require #1`. This is the authenticity anchor for the fiat leg.
`RAIL_PUBKEY` below denotes that verifying key.

```jsonc
{
  "v": 1,
  "order_id":       "...",
  "payment_id":     "rail's own settlement reference",
  "amount_ngn":     0,
  "recipient_hash": "...",          // rail recomputes from the account it actually credited
  "status":         "Settled | Failed | Pending",
  "settled_at":     "ISO-8601",
  "rail_id":        "identifier of the signing rail/PSP",
  "sig":            "signature over SHA256(canonical_json(all fields above)) by RAIL_PUBKEY"
}
```

- **The PSP is the Service's own provider**, and most PSPs authenticate webhooks with an
  **HMAC secret the Service holds** - which the Service could forge. That does **not**
  satisfy `require #1`. Make `RAIL_PUBKEY` one of:
  - a rail/PSP (or NIBSS / receiving-bank) **public key** that signs the receipt directly
    - ideal, needs rail support; or
  - the **independent Cosigner's** key, where the Cosigner fetches the settlement via its
    *own* rail/NIBSS access, verifies the credit against committed terms, and signs the
    result. Still deterministic - it checks an authoritative record, not its opinion.
  A Service-relayed HMAC webhook alone is insufficient (see `DESIGN.md §4`, `§12 Q2`).
- For higher-value orders, require **multiple independent signatures** (change
  `require #1` to an `m-of-k` check over distinct `RAIL_PUBKEY`s).

### 3.1 How the `payment_id` enters and is verified (Cosigner-fetch model)

The practical model when the PSP can't public-key-sign receipts:

1. The Service pays Emeka via its PSP and receives a `payment_id` (the PSP's reference
   for that payout). `payment_id` is *not* known at funding time, so it is **not** in the
   order commitment; it arrives later as the settlement input.
2. The `payment_id` is delivered to the Cosigner **encoded/encrypted to the Cosigner's
   key**, so a relaying Service can neither read nor alter it.
3. The Cosigner decodes it, extracts `payment_id`, and **queries the PSP itself** with
   its **own** credentials for that payment's `status`, `amount_ngn`, and credited
   account.
4. The Cosigner builds a `SignedSettlement` from the PSP's answer, **signs it with its
   own key**, and feeds it to `evaluate`. `verify_rail_sig` (require #1) then checks that
   signature against `RAIL_PUBKEY` = the Cosigner's confirmation key.
5. `evaluate` enforces the deterministic comparison (amount / recipient / status /
   expiry, §2). The network step is host-side (non-deterministic); the *decision* stays a
   pure, reproducible function of the signed confirmation.

The Service only ever supplies a `payment_id` to look up - never the proof of settlement
itself. Trust therefore rests on the Cosigner being independent and querying the PSP
honestly with its own access (federate it for strength - `DESIGN.md §4`).

## 4. From `Release` to a Bitcoin spend (the signers)

The escrow UTXO/VTXO is a Taproot multisig among three signers - **User**,
**Fiat Service**, **Cosigner** - with a leaf per outcome (`DESIGN.md §5.1`).

1. The Service submits the signed settlement message to the Cosigner.
2. The Cosigner recomputes `commitment`, runs `evaluate(...)`, and obtains `Release`
   (or not) - deterministically. (If the Cosigner is run as an internal `t-of-n` set,
   each member does this independently and they jointly produce the Cosigner signature.)
3. On `Release`, the **Cosigner and the Fiat Service co-sign the release leaf**
   (`MuSig2`), paying the Service. The Cosigner only signs a spend that (a) follows from
   `Release` and (b) pays the Service - so neither party can redirect funds, and the
   Service cannot sign alone.
4. The signed transaction moves the BTC to the Service. Replay guard: the `order_id` is
   marked released; a second settlement for it evaluates to non-`Release`.

No single signer can move funds: release needs **Cosigner + Service**, the Cosigner
signs only on a deterministic `Release` to the Service, and the User holds an independent
timelock refund. Theft would require **Cosigner + Service collusion** *and* - since
`evaluate` checks a signed message - a forged rail signature. v0.2 fraud proofs
(`DESIGN.md §5.4`) and an internal `t-of-n` Cosigner reduce this further.

## 5. Audit trail

Retain, per order: the committed `{bytecode, order}`, the rail-signed settlement
message, each executor's `evaluate` result, and the final txid. Because `evaluate` is
deterministic and the inputs are signed, the decision is **independently reproducible**
and non-repudiable - this doubles as the compliance record (`DESIGN.md §10`).
