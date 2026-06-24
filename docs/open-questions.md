# Open Questions

Design decisions still to be made. Distinct from [`ISSUES.md`](../ISSUES.md), which tracks
problems found in review; some entries cross-reference an issue.

1. **Cosigner operation**: who runs it; is it internally `t-of-n`; how independent from the
   Service? Same org as the Service is the weak case - keep it independent/diverse.
   (ISSUES.md #1.)
2. **Settlement authenticity** (the fiat-leg linchpin): which NGN rail/PSP, and can it
   provide a **public-key-signed** receipt - versus only an HMAC webhook to the Service,
   which the Service could forge? If not, does the **independent Cosigner** get its own
   rail/NIBSS access to confirm the credit on the receiving side? (DESIGN §4.)
3. **VM implementation**: Arch-style network vs. BitVM-style fraud proofs vs. bespoke
   FROST + `wasmtime` set. (DESIGN §8, ISSUES.md #2.)
4. **Verifiable execution / fraud proofs** (DESIGN §5.4): v0.1 threshold-only, or sooner?
5. **Refund timelock `T`**: value, given bank settlement SLAs and dispute windows.
6. **Contract bytecode governance**: fixed audited template, or general programmability with
   per-order consent?

> Rate sourcing and price-risk hedging (formerly an open question) are answered in
> [`docs/pricing-hedging.md`](pricing-hedging.md).
