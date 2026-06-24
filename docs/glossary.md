# Glossary

Quick definitions for the Bitcoin / contract-VM terms used across the design docs.
Aimed at readers who know fintech but not necessarily Bitcoin/Taproot internals.

| Term | Meaning |
|---|---|
| **UTXO** | Unspent Transaction Output - a discrete chunk of on-chain bitcoin spendable by satisfying its locking script. The escrow funds live in a UTXO (or its off-chain VTXO equivalent). |
| **VTXO** | Virtual UTXO - an off-chain output that can be transferred cheaply/instantly off-chain and **unilaterally exited** to the on-chain UTXO with the same locking script. Lets the escrow avoid an on-chain transaction per payment while preserving the same spend paths. |
| **UTXO/VTXO** | Shorthand for "the escrow funds, held either as an on-chain UTXO or an off-chain VTXO" - the design works identically either way. |
| **Taproot (P2TR)** | The Bitcoin output type enabling a key-path spend (looks like a single signature) and hidden script-path spends (tapleaves). The escrow uses three leaves: release `MuSig2(Cosigner, Service)`, cooperative-refund `MuSig2(Cosigner, User)`, and a timelock refund (User alone). |
| **Escrow signers** | The three keys on the escrow UTXO/VTXO: the **User (Alice)**, the **Fiat Service**, and the **Cosigner**. No single one can move funds; each spend path needs a specific combination. |
| **Release / refund leaf** | The Taproot script paths: *release leaf* = `Cosigner + Service` → Service (after payout); *cooperative-refund leaf* = `Cosigner + User` → User (early unwind); *timelock-refund leaf* = User alone after `T`. |
| **WASM** | WebAssembly - a portable, deterministic bytecode format. The escrow logic is compiled to WASM (from Rust/AssemblyScript) so it is auditable and runs identically everywhere. |
| **Contract VM** | The deterministic virtual machine (e.g. `wasmtime`/`wasmi`) that executes the WASM escrow module. The "programmable bitcoin interface" of this design. |
| **`evaluate`** | The pure predicate the WASM contract exposes: `(order, signed_settlement, now) → Release \| Refund`. Same inputs ⇒ same output, for anyone. |
| **Deterministic execution** | No network, no self-clock, no randomness - the property that lets any verifier re-run `evaluate` and confirm the decision. Removes executor discretion. |
| **Cosigner** | One of the three escrow signers. It *runs* the contract VM and co-signs the release leaf (with the Service) or the cooperative-refund leaf (with the User) per the deterministic result. Not a discretionary oracle. MAY be run internally as a `t-of-n` set for decentralization. |
| **MuSig2** | A 2-round multi-signature producing one aggregate Schnorr signature from two (or more) keys - used for the `Cosigner+Service` and `Cosigner+User` leaves so they look like a single key-path spend on-chain. |
| **Threshold signature / FROST** | A signature produced only when `t` of `n` signers cooperate (FROST = Flexible Round-Optimized Schnorr Threshold). Optional: used *inside* the Cosigner role so no single node embodies it; output is an ordinary Schnorr signature on-chain. |
| **Schnorr / BIP-340** | The signature scheme Taproot uses; also what FROST and the rail's settlement signatures produce. |
| **OP_CSV** | `OP_CHECKSEQUENCEVERIFY` - a relative-timelock opcode. Enforces "spendable only after N blocks," used for Alice's refund path (timelock `T`). |
| **Signed settlement message** | The authenticated settlement record (`payment_id`, amount, recipient_hash, status) the WASM verifies in-VM, signed by a key the Service can't control - the rail's public key, or the Cosigner's own confirmation key (§4). The fiat-leg authenticity anchor. |
| **Commitment** | `SHA256(contract_bytecode ‖ order)` bound into the Taproot UTXO/VTXO, so the Cosigner only acts on exactly the contract + terms Alice funded. |
| **recipient_hash** | `HMAC-SHA256(salt, bank_code ‖ account_number ‖ normalized_account_name)` - binds the verified recipient into the order. The per-order `salt` (shared, never published) is essential: a bare SHA256 of bank details is brute-forceable and would leak PII (ISSUES.md #6). |
| **Verifiable execution / fraud proof** | A v0.2 mechanism letting one honest verifier prove an executor deviated from correct WASM execution - pushing trust from "`t`-of-`n` honest" toward "1-of-`n` honest". |
| **Refund timelock `T`** | The relative timelock after which Alice can unilaterally reclaim the escrow with no executor cooperation. The self-custodial safety valve. |
| **NIP** | NIBSS Instant Payment - Nigeria's interbank instant transfer rail; also provides the account name-enquiry used to verify recipient bank details. |
| **NIBSS** | Nigeria Inter-Bank Settlement System - operator of NIP and core Nigerian payment infrastructure. |
| **PSP** | Payment Service Provider - the licensed entity through which the Service actually moves naira, and ideally the signer of the settlement message. A hard launch dependency. |
| **payment_id** | The rail's own reference for a settled naira payout; carried in the signed settlement message. |
