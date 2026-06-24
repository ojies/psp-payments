# Compliance (Nigeria)

> **Not legal advice.** This is an engineering-team orientation drafted from general
> knowledge current to early 2026. **Every figure, date, and rule below must be verified
> against primary sources and reviewed by Nigerian fintech counsel before launch.** A
> live, multi-source verification pass (deep research) is queued; this document is the
> working draft it will correct and expand.

Compliance is a **hard launch dependency**, not an afterthought. The product touches three
regulated activities at once: (a) exchanging a virtual asset for fiat, (b) paying funds
into Nigerian bank accounts, and (c) processing personal/financial data. Each has its own
regulator.

## 1. Legal status of crypto / VASPs

- **CBN 2021 restriction.** In Feb 2021 the Central Bank of Nigeria (CBN) directed banks
  not to service crypto businesses and to close such accounts. This did **not** make crypto
  illegal for individuals, but it cut off banking rails.
- **CBN Dec 2023 reversal.** CBN issued *Guidelines on Operations of Bank Accounts for
  Virtual Assets Service Providers (VASPs)* (Dec 2023), lifting the banking restriction and
  letting banks open **designated accounts** for **SEC-licensed** VASPs (banks still may not
  trade/hold crypto on own account). Verify the exact title/date and current amendments.
- **SEC as lead regulator.** The Securities and Exchange Commission (SEC) treats digital
  assets as securities/investments. Key instruments to verify:
  - *Rules on Issuance, Offering Platforms and Custody of Digital Assets* (2022).
  - *Accelerated Regulatory Incubation Programme* (ARIP, 2024) - an onboarding track for
    VASPs to operate provisionally while full registration matures.
  - *Investments and Securities Act (ISA) 2025* - reported to explicitly bring virtual/
    digital assets and VASPs/DASPs under SEC oversight. Confirm scope and definitions.
- **Implication for us:** exchanging BTC for naira is squarely a **VASP activity** under
  SEC's broad definition (exchange between virtual assets and fiat). The non-custodial /
  escrow framing (DESIGN §5) does **not** obviously exempt us - SEC's definition is about
  the *activity*, not custody. Assume SEC registration (or an ARIP slot, or a licensed
  partner) is required for the crypto leg.

## 2. Licensing the naira payout leg

Two regulators, two legs:

- **Crypto leg (SEC):** VASP/DASP registration or ARIP incubation. Reported requirements
  include significant minimum paid-up capital and registration fees - **verify current
  figures** (these have been high and have changed).
- **Fiat payout leg (CBN):** paying funds into Nigerian bank accounts is a payments
  activity. Relevant CBN payment licence categories (from the 2020 *New License
  Categorizations for the Nigerian Payments System*, verify amounts):
  - **Switching & Processing**, **PSSP** (Payment Solution Service Provider), **PTSP**,
    **Super-Agent**, **MMO** (Mobile Money Operator), **PSB** (Payment Service Bank).
  - For our payout, a **PSSP**-type licence or partnering with a licensed processor is the
    likely fit, **unless** the flow is classified as a remittance (below).

### Grey area: is BTC->NGN an "international money transfer" (IMTO)?
This is a genuine, consequential ambiguity:
- **IMTO view:** value originates abroad (sender's BTC) and is paid to a Nigerian
  beneficiary in naira - which *looks like* inbound remittance, governed by CBN's
  *Guidelines on International Money Transfer Services* (revised Jan 2024; IMTOs must pay
  beneficiaries in **naira** at the prevailing rate; banks may act as agents but not as
  IMTOs; verify current capital/fee requirements, which were eased in 2024).
- **VASP + local-payout view:** what crosses the border is a **virtual asset**, not fiat;
  the naira is paid from the Service's **local pre-funded float** via a licensed PSP. On
  this reading it is a domestic payout, not an IMTO money transfer.
- **Risk:** regulators may take the IMTO view, especially given FX sensitivity (§4).
  Resolve with counsel before launch; do not assume the lighter classification.

## 3. AML / CFT

- **Money Laundering (Prevention and Prohibition) Act 2022** - the core AML statute.
- **NFIU** (Nigerian Financial Intelligence Unit) - suspicious-transaction and
  currency-transaction reporting.
- **SCUML** registration for designated non-financial institutions; confirm whether our
  entity must register.
- **CBN AML/CFT/CPF Regulations** and **SEC AML rules** for VASPs - customer due diligence
  (CDD), tiered KYC, transaction monitoring, sanctions screening, record-keeping.
- **FATF Travel Rule** - originator/beneficiary information must travel with VASP transfers;
  bears directly on what we collect and share.
- **FATF grey list:** Nigeria was grey-listed (Feb 2023) and has been working through its
  action plan - **verify current status**, as it affects correspondent-banking friction and
  scrutiny.
- **Implication for us:** full KYC on the sender, beneficiary verification (we already do
  NIP name-enquiry, DESIGN §6), sanctions screening, limits, source-of-funds for larger
  amounts, and SAR/CTR reporting. The signed settlement records + contract-execution logs
  (DESIGN) form part of the audit trail. Note this interacts with the salted-`recipient_hash`
  privacy measure (ISSUES.md #6) - we must still retain recoverable KYC/AML records.

## 4. FX controls

- Nigeria liberalised its FX regime through 2023-2024 (unified windows; willing-buyer-
  willing-seller / Nigerian Foreign Exchange Market), with significant naira devaluation.
- CBN has been **hostile to sourcing FX via crypto / P2P** (e.g., 2024 enforcement actions
  against P2P platforms). A BTC->NGN business that visibly substitutes for FX inflows may
  attract scrutiny.
- IMTO rules require **naira payout** to beneficiaries; our model already pays naira, which
  aligns - but the FX-substitution optics (§2 grey area) are the sensitive part.

## 5. Data protection

- **Nigeria Data Protection Act 2023 (NDPA)** and the **Nigeria Data Protection Commission
  (NDPC)** govern processing of personal data (sender KYC, beneficiary bank details).
- Obligations to confirm: lawful basis, data-subject rights, security safeguards, breach
  notification, possible **DPO** appointment, and registration as a data controller/
  processor of major importance above thresholds.
- Engineering hooks: the salted `recipient_hash` (ISSUES.md #6) reduces on-ledger PII
  exposure, but raw bank/KYC data we hold off-ledger is fully in NDPA scope - encrypt at
  rest, minimise, and set retention aligned to AML record-keeping.

## 6. Tax

- A **digital-asset capital-gains tax** (reported ~10% on disposals, introduced via the
  Finance Act 2023) and **VAT** on services may apply - verify current rates and whether
  they hit the user, the Service's margin, or both. Confirm withholding obligations.

## 7. Legitimate entry paths and grey areas

Lawful structuring options only. For each, the enforcement risk is real until confirmed by
counsel; none of these is a way to avoid AML/KYC, sanctions, or licensing.

| Path | What it is | Risk / uncertainty |
|---|---|---|
| **Partner with a licensed PSP/IMTO/bank** | Run the naira payout leg through an entity that already holds the CBN licence (BaaS-style), rather than holding it ourselves. | Most credible fast path. Depends on partner appetite and their compliance acceptance of a crypto-linked flow. |
| **SEC ARIP incubation** | Provisional authorisation for the VASP/crypto leg while full registration matures. | Time-boxed, conditions attached; confirm it is still open and the obligations. |
| **CBN Regulatory Sandbox** | Test an innovative model under supervision with relief from some requirements. | Limited cohort/scope; supervised; not a permanent licence. |
| **Non-custodial / escrow framing** | Argue the Service never custodies user BTC (multisig escrow incl. the user). | Weak as a licensing exemption - SEC regulates the *activity* (BTC<->fiat exchange), not just custody. Useful for risk posture, not as a shield. |
| **IMTO-vs-domestic-payout classification** (§2) | Argue the naira leg is a domestic payout funded by local float, not an inbound money transfer. | Genuine ambiguity; regulators may disagree given FX optics. Get a written position from counsel/regulator. |
| **Tiered-KYC low-value tier** | Use Nigeria's tiered KYC to reduce friction on small transactions within published limits. | Legitimate only within the actual limits; still requires monitoring and aggregation controls. |

## 8. Recommended posture (pending counsel)

1. Assume **both** an SEC VASP/ARIP track **and** a CBN-licensed payout partner are needed.
2. Treat the **IMTO classification** (§2) as the key open legal question - get it answered
   in writing before launch.
3. Stand up **AML/CFT + NDPA** programmes from day one (KYC, screening, monitoring,
   reporting, DPO, retention).
4. Engage CBN Sandbox / SEC ARIP early if going direct.

## Sources to verify (for the deep-research pass)

CBN VASP account guidelines (2023); CBN IMTO guidelines (rev. 2024); CBN payment-system
licence categorisations (2020); SEC digital-asset rules (2022); SEC ARIP (2024); ISA 2025;
Money Laundering (Prevention and Prohibition) Act 2022; CBN/SEC AML/CFT regulations; FATF
Nigeria status; NDPA 2023; Finance Act digital-asset tax provisions. Confirm titles, dates,
amounts, and current force of each.
