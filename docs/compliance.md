# Compliance (Nigeria)

> **Not legal advice.** Engineering-team orientation, researched 2026-06-24 against primary
> sources (SEC, CBN, NDPC, FATF, gazetted Acts) and corroborating law-firm analyses, then
> adversarially fact-checked. Findings are tagged by confidence. **Sections 2 and 4 (the
> fiat-payout/IMTO leg and FX controls) are under-evidenced** - those primary sources did
> not survive verification in this pass and must be confirmed with Nigerian counsel before
> launch. Citations are numbered; see [Sources](#sources).

Compliance is a **hard launch dependency**. The product touches three regulated activities:
(a) exchanging a virtual asset for fiat, (b) paying funds into Nigerian bank accounts, and
(c) processing personal/financial data. Each has its own regulator.

## Executive summary

As of mid-2026 the Nigerian regime is substantially clarified versus 2021-2023. The **SEC
regulates virtual-asset activity on an activity basis** (capturing even foreign operators
targeting Nigerians), via its 2022 Digital Assets Rules, the June-2024 **ARIP** onboarding
gateway, December-2024 amendments (higher fees, new DAI category), and **ISA 2025** which
statutorily anchors SEC oversight. **AML/CFT is firm**: the MLPPA 2022 defines VASPs as
financial institutions and virtual assets as funds; Nigeria **exited the FATF grey list on
24 Oct 2025** (delisting does not reduce domestic scrutiny). **Data protection** (NDPA 2023
+ GAID 2025) will classify a fintech holding bank/KYC data as a controller of major
importance by sector. **Tax**: the flat 10% digital-asset CGT (Finance Act 2023) is
**superseded for 2026 by the Nigeria Tax Act 2025** (progressive, up to 25%). Strongest
lawful entry paths: **partner with a licensed PSP/IMTO/bank** for the fiat leg and **enter
SEC ARIP** for the crypto leg; the IMTO-vs-domestic-payout classification and the
non-custodial/escrow framing remain genuine but enforcement-risky ambiguities.

## 1. Crypto / VASP status (SEC) - well evidenced

- **Timeline.** CBN banking ban 5 Feb 2021 → reversed 22 Dec 2023 (CBN *Guidelines on
  Operations of Bank Accounts for VASPs*, letting banks service SEC-licensed VASPs) →
  **ISA 2025** statutorily brings virtual/digital assets and VASPs/DASPs under SEC. [1][9]
- **Activity-based scope (high confidence).** The 2022 SEC Rules define a VASP as any person
  whose activities involve DLT/virtual-asset services - reception, transmission and
  execution of orders, dealing on own account, portfolio management, custody/nominee - and
  **explicitly extend to foreign/non-resident operators that actively target Nigerian
  investors**. ARIP repeats this "irrespective of physical location." [1][2] **Implication:**
  a BTC->NGN escrow/cosigner service plausibly performs enumerated VASP activities
  (reception/transmission/execution, transfer of virtual assets), so the **non-custodial
  framing is unlikely to exempt us** - SEC regulates the activity, not custody.
- **Registration categories.** DAOP (offering platform), DAX (exchange), DAC (custodian),
  and - added by the **16 Dec 2024 Exposure Amendments** (targeted effective 30 Jun 2025) -
  a fourth category **DAI (Digital Asset Intermediary)** for brokers/dealers, portfolio
  managers, advisers. [4]
- **Capital & fees.** DAOP minimum paid-up capital **NGN 500,000,000** plus a fidelity bond
  >=25% (NGN 125M) under the 2022 Rules (medium confidence; amendments left minimum capital
  unchanged). [1][4] The Dec-2024 amendments **raised fees sharply** (DAOP processing
  NGN 300k->5M; registration ->NGN 50M; sponsored individual NGN 100k->500k). [4]
  > A widely-quoted "NGN 30M DAOP registration fee" was **refuted** in verification; the
  > Dec-2024 figure is NGN 50M. Confirm current figures against the live SEC rules.
- **ARIP (high confidence).** The *Accelerated Regulatory Incubation Programme* (framework
  dated **21 Jun 2024**) grants an **Approval-in-Principle** (valid up to 12 months) pending
  full Digital Assets Rules operationalization, and the New Rules make ARIP the **mandatory
  onboarding gateway** (initial assessment via SEC ePortal). Eligibility: **Nigerian
  incorporation with a resident CEO/MD** and a pending/intended VASP/DISP registration.
  Fees: **NGN 2,000,000 non-refundable** processing + a fidelity bond >=25% of the required
  shareholder fund; unauthorized commercial VASP activity carries a **NGN 20,000,000**
  penalty. [2][3]

## 2. Fiat payout leg (CBN) - UNDER-EVIDENCED, confirm with counsel

The primary CBN sources for this leg (payment-licence categories; revised IMTO guidelines)
were located but **did not survive this verification pass**, so treat the following as
leads, not settled law:
- **IMTO angle.** CBN's *Revised Guidelines on International Money Transfer Services*
  (Jan 2024) reportedly require beneficiaries to be **paid in naira**, and in Feb 2024 CBN
  limited inbound IMTO payouts to naira; foreign IMTOs were reportedly subject to a **USD 1m
  minimum operating capital** (verify). [11][12] Banks may act as agents but not as IMTOs
  (verify).
- **Payment-licence categories** (Switching & Processing, PSSP, PTSP, Super-Agent, MMO, PSB)
  and their capital floors were **not verified here** - confirm against the CBN licence
  framework.
- **Open classification question (genuine grey area).** Is an inbound BTC->NGN payout an
  **IMTO money transfer** (foreign-origin value paid to a Nigerian beneficiary) or a
  **domestic payout funded by local naira float** (only a *virtual asset* crosses the
  border)? Unresolved; the FX-substitution optics (s.4) make regulators likely to lean
  IMTO. **Get a written position from counsel/CBN before launch.**

## 3. AML / CFT - well evidenced

- **MLPPA 2022** (Act No. 14, enacted **12 May 2022**) defines "financial institution" to
  **include VASPs** and "funds" to **include virtual assets** - so we are a financial
  institution for AML purposes regardless of framing, with full CDD/STR duties. [5]
- **Mandatory KYC/CDD (s.4):** identify and verify customers and beneficial owners; triggers
  are establishing a business relationship, occasional transactions above threshold, **wire
  transfers**, or **any suspicion** (regardless of threshold). [5] So tiered-KYC can lawfully
  reduce friction on small payouts, but suspicion and wire transfers are independent
  triggers.
- **FATF grey list: EXITED 24 Oct 2025** (listed since Feb 2023, action plan completed).
  Delisting eases correspondent-banking friction but **does not reduce domestic scrutiny**.
  [6]
- **Reported (unverified):** CBN began an **AML/CFT/CPF supervision pilot for select VASPs**
  in 2026 (grounded in MLPPA 2022, CBN Act 2007, BOFIA 2020) [13] - a sign of active direct
  supervision; confirm.
- Still to confirm: SCUML registration mechanics, NFIU STR/CTR reporting, and FATF
  **travel-rule** implementation for VASPs in Nigeria.

## 4. FX controls - partially evidenced

- CBN unified the FX windows in 2023 into a **willing-buyer-willing-seller** regime (later
  the **Nigerian Foreign Exchange Market, NFEM**). [14]
- CBN/SEC have been **hostile to sourcing FX via crypto/P2P**: in Feb 2024 **Binance
  disabled its naira P2P** feature amid enforcement pressure. [15] A BTC->NGN business that
  visibly substitutes for FX inflows may attract scrutiny - the sensitive part of the s.2
  classification question.

## 5. Data protection (NDPA 2023 + GAID 2025) - well evidenced

- A **data controller/processor of major importance** must **register with the NDPC within
  six months**. [7] A fintech holding bank/KYC data is captured **by sector**: GAID 2025
  Schedule 7 designates anyone processing in listed sectors (incl. **Financial** and
  E-Commerce) regardless of headcount (alternative triggers: >200 data subjects in 6 months,
  or commercial ICT services). [8]
- **GAID tiers** (Ultra-High / Extra-High / Ordinary-High); UHL/EHL register once + annual
  Compliance Audit Returns, OHL renews annually. Must **designate a DPO** (NDPA s.32), and
  on a risky breach **notify NDPC within 72 hours** (immediate notice to data subjects on
  high-risk breaches, NDPA s.40). GAID issued 20 Mar 2025, effective 19 Sep 2025. [7][8]
- Engineering hook: the salted `recipient_hash` (ISSUES.md #6) limits on-ledger PII, but raw
  bank/KYC we hold off-ledger is fully in NDPA scope - encrypt at rest, minimise, and align
  retention to AML record-keeping.

## 6. Tax - well evidenced, time-sensitive

- Finance Act 2023 added digital assets as chargeable for **10% CGT** on disposal. [9]
- **Superseded for 2026:** the **Nigeria Tax Act 2025** (signed 26 Jun 2025, effective
  **1 Jan 2026**) taxes digital-asset gains as chargeable gains at **progressive rates up to
  25%** (first ~NGN 800,000 exempt) for individuals, or CIT for companies. [10] **Model the
  NTA 2025 position, not the old flat 10%.** Confirm VAT treatment of the service margin.

## 7. Legitimate entry paths and grey areas

Lawful structuring only - none of this avoids AML/KYC, sanctions, or licensing.

| Path | What it is | Enforcement risk / uncertainty |
|---|---|---|
| **Partner with a licensed PSP/IMTO/bank** | Run the naira leg through an entity that already holds the CBN licence (BaaS-style). | Most credible fast path. Depends on partner appetite + their compliance acceptance of a crypto-linked flow. |
| **SEC ARIP** | Mandatory onboarding gateway for the crypto leg; AIP valid up to 12 months. [2][3] | Now effectively required, not optional. Needs Nigerian incorporation + resident CEO/MD + NGN 2M fee + fidelity bond. |
| **CBN Regulatory Sandbox** | Supervised testing of an innovative model with some relief. | Limited cohort/scope, supervised, not a permanent licence. (Confirm current cohort.) |
| **Non-custodial / escrow framing** | Argue the Service never custodies user BTC. | **Weak as an exemption** - SEC's definition is activity-based and lists reception/transmission/execution and transfer of virtual assets (s.1). Useful for risk posture, not a shield. |
| **IMTO-vs-domestic-payout** (s.2) | Argue the naira leg is a domestic payout funded by local float, not inbound money transfer. | **Genuine ambiguity**, but FX-substitution optics cut against it. Get a written regulator/counsel position. |
| **Tiered-KYC low-value tier** | Use tiered KYC to cut friction on small payouts within published limits. | Lawful only within actual limits; suspicion and wire transfers still trigger full CDD (MLPPA s.4). [5] |

## 8. Recommended posture (pending counsel)

1. Assume **both** an SEC ARIP/VASP track **and** a CBN-licensed payout partner are needed.
2. Treat the **IMTO classification** (s.2) as the key open legal question - resolve in
   writing before launch.
3. Stand up **AML/CFT + NDPA** programmes from day one (KYC/CDD, screening, monitoring,
   STR/CTR, DPO, 72-hour breach process, retention).
4. Model tax under **NTA 2025**, not the old 10% CGT.
5. Engage SEC ARIP and explore the CBN Sandbox early if going direct rather than via a
   partner.

## Open / unverified (carry into legal review)

- CBN payment-licence categories and capital floors (s.2). [gap]
- Revised 2024 IMTO guidelines: exact capital/fees, naira-payout rule, bank-as-agent (s.2).
  [gap]
- The IMTO-vs-domestic-payout legal classification (s.2). [gap]
- NFEM FX regime detail and any explicit prohibition on settling FX via crypto (s.4). [gap]
- SCUML registration + NFIU reporting mechanics; FATF travel-rule application (s.3). [gap]
- Precise ISA 2025 text on VASP/DASP definitions (s.1). [gap]
- Confirm the Dec-2024 SEC amendment final-rule wording on the live SEC site (s.1).

## Sources

1. SEC, *Rules on Issuance, Offering Platforms and Custody of Digital Assets* (11 May 2022) - https://sec.gov.ng/documents/8/Rules-on-Issuance-Offering-and-Custody-of-Digital-Assets.pdf
2. SEC, *ARIP Framework for Onboarding of VASPs/DISPs* (21 Jun 2024) - https://sec.gov.ng/documents/1294/ARIP-Framework-for-the-Onboarding-of-VASPs_4624.pdf
3. SEC, ARIP checklist for VASP onboarding - https://home.sec.gov.ng/about/resources/checklists/accelerated-regulatory-incubation-program-arip-checklist-for-vasp-onboarding/
4. Templars, *SEC Further Tightens Rules on Digital Assets* (analysis of 16 Dec 2024 Exposure Amendments) - https://www.templars-law.com/app/uploads/2025/01/SEC-Further-Tightens-Rules-on-Digital-Assets-with-New-Amendments.pdf
5. *Money Laundering (Prevention and Prohibition) Act 2022* (12 May 2022) - https://placng.org/i/wp-content/uploads/2022/05/Money-Laundering-Prevention-and-Prohibition-Act-2022.pdf
6. Federal Ministry of Finance, *Nigeria Exits FATF Grey List* (24 Oct 2025) - https://finance.gov.ng/nigeria-exits-fatf-grey-list-a-turning-point-for-investor-confidence-economic-growth/ ; FATF black-and-grey lists - https://www.fatf-gafi.org/en/countries/black-and-grey-lists.html
7. *Nigeria Data Protection Act 2023* - https://cert.gov.ng/ngcert/resources/Nigeria_Data_Protection_Act_2023.pdf
8. NDPC, *NDPA General Application and Implementation Directive (GAID) 2025* (20 Mar 2025; eff. 19 Sep 2025) - https://ndpc.gov.ng/wp-content/uploads/2025/07/NDP-ACT-GAID-2025-MARCH-20TH.pdf
9. PwC, *Nigeria Finance Act 2023* (digital-asset 10% CGT) - https://www.pwc.com/ng/en/assets/pdf/nigeria-finance-act-2023.pdf
10. KPMG, *The Nigeria Tax Act (NTA) 2025* - https://assets.kpmg.com/content/dam/kpmg/ng/pdf/2025/06/The%20Nigeria%20Tax%20Act%20(NTA),%202025.pdf
11. CBN, *Revised Guidelines on International Money Transfer Services* (Jan 2024) - https://www.cbn.gov.ng/Out/2024/TED/Revised%20IMTO%20Guidelines%20-%20January,%202024.pdf *(not fully verified)*
12. Nairametrics, *CBN limits IMTO inflow payouts to naira* (4 Feb 2024) - https://nairametrics.com/2024/02/04/cbn-stops-outbound-international-money-transfer-transactions-limits-inflow-payouts-to-naira/
13. Mondaq, *CBN commences AML/CFT/CPF supervision pilot for select VASPs* (2026) - https://www.mondaq.com/nigeria/fintech/1772066/ *(reported, unverified)*
14. Mondaq, *Revised Guidelines for the Nigerian Foreign Exchange Market (NFEM)* - https://www.mondaq.com/nigeria/financial-services/1564766/
15. Nairametrics, *Binance disables the naira feature on its P2P market* (29 Feb 2024) - https://nairametrics.com/2024/02/29/binance-disables-the-naira-feature-on-its-p2p-market/
16. Chambers, *Fintech 2026 - Nigeria: Trends and Developments* - https://practiceguides.chambers.com/practice-guides/fintech-2026/nigeria/trends-and-developments
