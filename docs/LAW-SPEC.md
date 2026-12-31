# LAW-SPEC: Norway 2026 Aksjesparekonto (ASK) & Equity Tax (1.72× Factor = 37.84%) (`no-ask-skatt`)

## 1. Metadata & Effective Window
- **App Slug**: `no-ask-skatt`
- **Jurisdiction**: Norway (NO — Skatteetaten)
- **Statute / Scheme**: Skatteloven § 10-21 (Aksjesparekonto — Tax-Free Withdrawal of Cost Basis + Skjermingsfradrag; Excess Taxed at 1.72 Oppjusteringsfaktor × 22% Alminnelig Inntekt = 37.84% Effective Rate)
- **Active Law Window**: `2026-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: NOK (kr); rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Skatteetaten (Norwegian Tax Administration) | Aksjesparekonto (ASK) — Skattefritt uttak av innskudd + skjermingsfradrag; 1,72 oppjusteringsfaktor × 22 % = 37,84 % (2026) | https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/aksjer-og-verdipapirer/om/aksjesparekonto-ask/ |
| S2 | Skatteetaten (Norwegian Tax Administration) | Skattesatser 2026 — Alminnelig inntekt 22 % & Oppjusteringsfaktor aksjeinntekt 1,72 | https://www.skatteetaten.no/satser/alminnelig-inntekt/ |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `depositedCostBasisNok` | number | `>= 0` | `200000` | Cumulative original deposits (*innskudd / kostpris*) into the ASK. |
| `unusedSkjermingNok` | number | `>= 0` | `10000` | Accumulated unused *skjermingsfradrag* (risk-free allowance) on the ASK. |
| `withdrawalAmountNok` | number | `>= 0` | `250000` | Gross cash withdrawn from the ASK. |

### 3.2 Core Statutory Constants (2026, S1, S2)
1. **Tax-Free Withdrawal Allowance**: `depositedCostBasisNok + unusedSkjermingNok`.
2. **Upward Adjustment Factor (*Oppjusteringsfaktor*)**: **`1.72`**.
3. **Ordinary Income Tax Rate (*Alminnelig inntekt*)**: **`22%`** (`0.22`).
4. **Effective Tax Rate on Taxable ASK Withdrawal**: `1.72 × 22%` = **`37.84%`** (`0.3784`).

### 3.3 Exact Calculation Algorithm
```text
taxFreeLimitNok = depositedCostBasisNok + unusedSkjermingNok
taxableWithdrawalNok = max(0, withdrawalAmountNok - taxFreeLimitNok)
adjustedIncomeNok = round2(taxableWithdrawalNok * 1.72)
askTaxNok = round2(adjustedIncomeNok * 0.22) # = round2(taxableWithdrawalNok * 0.3784)
netWithdrawalNok = round2(withdrawalAmountNok - askTaxNok)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (Withdraw <= cost basis: deposit NOK 200,000, withdraw NOK 150,000 -> NOK 0 tax)**: `depositedCostBasisNok=200000, unusedSkjermingNok=0, withdrawalAmountNok=150000, taxableWithdrawalNok=0, askTaxNok=0` (S1).
2. **Case 2 (Withdraw cost basis + skjerming exact: NOK 200,000 + NOK 10,000 -> NOK 0 tax)**: `depositedCostBasisNok=200000, unusedSkjermingNok=10000, withdrawalAmountNok=210000, askTaxNok=0` (S1).
3. **Case 3 (NOK 100,000 taxable gain withdrawn -> adjusted NOK 172,000 × 22% = NOK 37,840 tax)**: `depositedCostBasisNok=200000, unusedSkjermingNok=0, withdrawalAmountNok=300000, taxableWithdrawalNok=100000, askTaxNok=37840, netWithdrawalNok=262160` (S1, S2).
4. **Case 4 (With NOK 15,000 skjerming on NOK 300,000 withdrawal -> taxable NOK 85,000 × 37.84% = NOK 32,164 tax)**: `depositedCostBasisNok=200000, unusedSkjermingNok=15000, withdrawalAmountNok=300000, taxableWithdrawalNok=85000, askTaxNok=32164` (S1).
5. **Case 5 (Realized sale inside ASK without cash withdrawal -> NOK 0 current tax due to tax deferral)**: `withdrawalAmountNok=0, askTaxNok=0` (S1).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified Norway 2026 Aksjesparekonto (cost basis + skjerming tax-free withdrawal, 1.72×22% = 37.84% effective rate) across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | R0 Auditor P2-T3-B11 NL-NO | `verified-enacted-in-force` | MATCH (LOW): calc.js calculateAsk (37.84% effective rate in øre with cost basis + skjerming) matches all 5 spot checks identically. | S1, S2 |
