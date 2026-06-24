# Order / Escrow State Machine

Every remittance is an **order** identified by a single-use `order_id`. This is the
authoritative lifecycle the Service and the Cosigner agree on.

## States

| State | Meaning | BTC location |
|---|---|---|
| `QUOTED` | Quote issued, contract bytecode + terms + `order_id` returned to Alice. Rate has an expiry. | Alice's wallet (unlocked) |
| `FUNDED` | Alice locked BTC into the Taproot escrow UTXO/VTXO; order registered with the Cosigner. | Escrow UTXO/VTXO |
| `PAYING` | Service initiated the naira payout to the recipient bank. | Escrow |
| `PAID` | Rail confirmed settlement; Service holds the rail-signed settlement message. | Escrow |
| `EVALUATED` | Cosigner ran `evaluate(...)` → `Release`; Cosigner + Fiat Service co-signed the release leaf. | Escrow (release tx ready/broadcast) |
| `RELEASED` | The release spend confirmed; BTC moved to the Service. **Terminal (success).** | Service |
| `REFUNDING` | Order aborted; unwind in progress (cooperative or timelock). | Escrow → Alice |
| `REFUNDED` | Alice reclaimed the BTC. **Terminal (refund).** | Alice |
| `EXPIRED` | Quote expired before funding. **Terminal (no-op).** | Alice (never locked) |

## Transitions

```mermaid
stateDiagram-v2
    [*] --> QUOTED
    QUOTED --> FUNDED: Alice funds Taproot escrow
    QUOTED --> EXPIRED: quote expiry, never funded
    FUNDED --> PAYING: Service starts NGN payout
    FUNDED --> REFUNDING: Alice aborts / Service declines
    PAYING --> PAID: rail returns signed Settled message
    PAYING --> REFUNDING: payout failed / rejected
    PAID --> EVALUATED: Cosigner runs evaluate() → Release; Cosigner+Service co-sign
    PAID --> REFUNDING: evaluate() ≠ Release (mismatch / not settled)
    EVALUATED --> RELEASED: release spend confirms
    REFUNDING --> REFUNDED: cooperative unwind OR timelock T elapsed
    RELEASED --> [*]
    REFUNDED --> [*]
    EXPIRED --> [*]
```

## Invariants

1. **Fiat-first.** No transition reaches `EVALUATED`/`RELEASED` unless `PAID` happened
   first. The Service is always out the naira before any BTC can move.
2. **No release without a passing `evaluate`.** `EVALUATED` requires the Cosigner's
   deterministic contract to return `Release` (then Cosigner + Service co-sign the release
   leaf), which requires a valid rail-signed `Settled` message matching all committed
   terms. No discretion, no shortcut.
3. **Refund is always reachable** from `FUNDED`, `PAYING`, `PAID` until `EVALUATED` - and
   unconditionally via the timelock `T`, with no executor cooperation.
4. **Single-use `order_id`.** Once released, the contract rejects any further settlement
   for that `order_id` (replay protection).
5. **Exact-match release.** `evaluate` requires `amount_ngn` and `recipient_hash` to
   match the funded order exactly. Partial/altered payout ⇒ non-`Release` ⇒ refund.

## Two refund routes out of `REFUNDING`

- **Cooperative (fast):** `evaluate` returns `Refund { to: Alice }` on a rail-signed
  *failure* message (or a Service+Alice co-signed cancel); the **Cosigner co-signs the
  cooperative-refund leaf with the User** before `T`. Used when all parties agree the
  order failed.
- **Unilateral (backstop):** after relative timelock `T` (`OP_CSV`), Alice spends the
  timelock-refund leaf with her key alone. Needs no Cosigner or Service cooperation - the
  guarantee that funds are never permanently stuck.

## Timing constraints

```
quote_expiry  <  funding deadline              (rate-risk window)
payout SLA + evaluation/signing latency  ≪  T  (the honest release must beat the refund timelock)
T            =  rail settlement SLA + dispute window + safety margin   (suggest 24-48h in blocks)
order.expiry ≤  T                              (evaluate() rejects after expiry; refund takes over)
```

If `T` is too short, a slow-but-valid payout could race Alice's refund; if too long,
Alice's funds are locked unnecessarily on failure. Tune against real rail SLAs.

## Failure & edge cases

| Scenario | Handling |
|---|---|
| Naira payout fails at the bank | No `Settled` message exists, so `evaluate` never returns `Release`. Alice refunds via the timelock path after `T`, or all parties cooperate in an early unwind (below). |
| Payout succeeds but the Cosigner is unavailable | The release leaf needs the Cosigner's co-signature, so release waits until it returns. Run it HA (and optionally as an internal `t-of-n`). If permanently dead, the Service eats the loss (paid naira, can't release) → motivates Cosigner SLA / decentralization. |
| Alice never funds after quote | Quote expires (`rate_quote` expiry). No payout sent. No-op. |
| Quote rate moves before funding | Quote has short expiry; re-quote required. |
| Recipient account invalid / name mismatch | Caught at the quote step (NIP name-enquiry). Payout never initiated. |
| Double-release / replay | `order_id` is single-use; the contract rejects a settlement whose `order_id` was already released. |
| Partial bank settlement | `evaluate` requires exact `amount_ngn`; mismatch ⇒ non-`Release` ⇒ refund path. |
| Service tries to claim without paying | No authenticated `Settled` message ⇒ `verify_rail_sig`/match fails ⇒ `evaluate` ≠ `Release` ⇒ the Cosigner won't co-sign the release leaf ⇒ release impossible (the Service can't sign alone). |

**Cooperative early-refund path (recommended):** the WASM `evaluate` can also return
`Decision::Refund { to: Alice }` on a rail-signed *failure* message (or a Service+Alice
co-signed cancel), letting the **Cosigner co-sign the cooperative-refund leaf with the
User** before `T`. The timelock stays as the no-cooperation backstop, not the default.

> The Service holds a **free option** here: between funding and payout it can simply not
> pay and let Alice hit the timelock refund, risk-free. See [`ISSUES.md` #3](../ISSUES.md).
