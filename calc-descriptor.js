'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "no-ask-skatt",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "D",
    "E",
    "G"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "NO",
    "jurisdiction": "NO-National",
    "taxYear": "2025-2026",
    "effectiveFrom": "2025-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "Skatteetaten",
    "officialUrl": "https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/aksjer-og-verdipapirer/om/aksjesparekonto-ask/",
    "checkedAt": "2026-12-31",
    "timeZone": "Europe/Oslo",
    "sources": [
      "Skatteloven § 10-21 (Aksjesparekonto — Tax-Free Withdrawal of Cost Basis + Skjermingsfradrag)",
      "Skatteetaten — Aksjesparekonto (ASK) (2026): https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/aksjer-og-verdipapirer/om/aksjesparekonto-ask/",
      "Skatteetaten — Skattesatser 2026 (Alminnelig inntekt 22%, Oppjusteringsfaktor 1.72, effective 37.84%): https://www.skatteetaten.no/satser/alminnelig-inntekt/"
    ],
    "exclusions": [
      "Applies to Norwegian personal tax residents; excludes corporate shareholders (fritaksmetoden), assets ineligible for ASK, and wealth tax (formuesskatt)",
      "Multi-year skjermingsrente estimator runs as an auxiliary local helper defaulting to 3.6% (2025 official rate) pending Skatteetaten announcement of 2026 rate in Jan 2027"
    ],
    "assumptions": [
      "Single withdrawal or distribution event evaluated in exact integer øre (1 NOK = 100 øre)",
      "Effective tax rate 37.84% (3784/10000 = 1.72 × 22%) rounded HALF_UP to nearest øre; netCash = effectiveWithdrawal - tax guarantees zero rounding drift"
    ]
  },
  "ruleSets": [
    {
      "id": "no-ask-2025-2026",
      "from": "2025-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "no2025_2026"
    }
  ],
  "format": {
    "currency": "NOK",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "mode",
      "type": "enum",
      "options": [
        "ask",
        "direct"
      ],
      "default": "ask",
      "privacy": "private",
      "required": true
    },
    {
      "id": "marketValue",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "520000",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "costBasis",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "320000",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "unusedSkjerming",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "28500",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "withdrawal",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "380000",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "closeAccountWithLoss",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "directKind",
      "type": "enum",
      "options": [
        "dividend",
        "sale"
      ],
      "default": "dividend",
      "privacy": "private",
      "required": true
    },
    {
      "id": "directProceeds",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "50000",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "directCostBasis",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "0",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "directSkjerming",
      "type": "money",
      "min": "0",
      "max": "10000000000000",
      "default": "4200",
      "allowSpaceGrouping": true,
      "privacy": "private",
      "required": true
    }
  ],
  "presets": [
    {
      "id": "sample-ask-380k",
      "kind": "synthetic",
      "values": {
        "mode": "ask",
        "marketValue": "520000",
        "costBasis": "320000",
        "unusedSkjerming": "28500",
        "withdrawal": "380000",
        "closeAccountWithLoss": false,
        "directKind": "dividend",
        "directProceeds": "50000",
        "directCostBasis": "0",
        "directSkjerming": "4200"
      }
    },
    {
      "id": "direct-dividend-50k",
      "kind": "synthetic",
      "values": {
        "mode": "direct",
        "marketValue": "520000",
        "costBasis": "320000",
        "unusedSkjerming": "28500",
        "withdrawal": "380000",
        "closeAccountWithLoss": false,
        "directKind": "dividend",
        "directProceeds": "50000",
        "directCostBasis": "0",
        "directSkjerming": "4200"
      }
    }
  ],
  "params": {
    "no2025_2026": {
      "oppjusteringNum": "172",
      "oppjusteringDen": "100",
      "effectiveRateBps": "3784",
      "bpsDen": "10000"
    }
  },
  "nodes": [
    {
      "id": "askWithdrawalExceedsValue",
      "op": "logic.gt",
      "args": [
        "$in.withdrawal",
        "$in.marketValue"
      ]
    },
    {
      "id": "askEffectiveWithdrawal",
      "op": "math.min",
      "args": [
        "$in.withdrawal",
        "$in.marketValue"
      ]
    },
    {
      "id": "askFromCostBasis",
      "op": "math.min",
      "args": [
        "$n.askEffectiveWithdrawal",
        "$in.costBasis"
      ]
    },
    {
      "id": "askAfterCostBasis",
      "op": "math.sub",
      "args": [
        "$n.askEffectiveWithdrawal",
        "$n.askFromCostBasis"
      ]
    },
    {
      "id": "askFromSkjerming",
      "op": "math.min",
      "args": [
        "$n.askAfterCostBasis",
        "$in.unusedSkjerming"
      ]
    },
    {
      "id": "askTaxFreeUsed",
      "op": "math.add",
      "args": [
        "$n.askFromCostBasis",
        "$n.askFromSkjerming"
      ]
    },
    {
      "id": "askTaxableGainRaw",
      "op": "math.sub",
      "args": [
        "$n.askEffectiveWithdrawal",
        "$n.askTaxFreeUsed"
      ]
    },
    {
      "id": "askTaxableGain",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.askTaxableGainRaw"
      ]
    },
    {
      "id": "askGrossedUp",
      "op": "math.mulDivRound",
      "args": [
        "$n.askTaxableGain",
        "$p.oppjusteringNum",
        "$p.oppjusteringDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "askTax",
      "op": "math.mulDivRound",
      "args": [
        "$n.askTaxableGain",
        "$p.effectiveRateBps",
        "$p.bpsDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "askNetCash",
      "op": "math.sub",
      "args": [
        "$n.askEffectiveWithdrawal",
        "$n.askTax"
      ]
    },
    {
      "id": "askTotalAccountGain",
      "op": "math.sub",
      "args": [
        "$in.marketValue",
        "$in.costBasis"
      ]
    },
    {
      "id": "askIsAtLoss",
      "op": "logic.lt",
      "args": [
        "$in.marketValue",
        "$in.costBasis"
      ]
    },
    {
      "id": "askHasPositiveValue",
      "op": "logic.gt",
      "args": [
        "$in.marketValue",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "askIsFullAmount",
      "op": "logic.eq",
      "args": [
        "$n.askEffectiveWithdrawal",
        "$in.marketValue"
      ]
    },
    {
      "id": "askIsFullWithdrawal",
      "op": "logic.and",
      "args": [
        "$n.askHasPositiveValue",
        "$n.askIsFullAmount"
      ]
    },
    {
      "id": "askLossEligible",
      "op": "logic.and",
      "args": [
        "$in.closeAccountWithLoss",
        "$n.askIsAtLoss",
        "$n.askIsFullWithdrawal"
      ]
    },
    {
      "id": "askLossAmount",
      "op": "math.sub",
      "args": [
        "$in.costBasis",
        "$in.marketValue"
      ]
    },
    {
      "id": "askDeductibleLoss",
      "op": "logic.if",
      "args": [
        "$n.askLossEligible",
        "$n.askLossAmount",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "askGrossedUpLoss",
      "op": "math.mulDivRound",
      "args": [
        "$n.askDeductibleLoss",
        "$p.oppjusteringNum",
        "$p.oppjusteringDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "askTaxSavingFromLoss",
      "op": "math.mulDivRound",
      "args": [
        "$n.askDeductibleLoss",
        "$p.effectiveRateBps",
        "$p.bpsDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "askRemainingValue",
      "op": "math.sub",
      "args": [
        "$in.marketValue",
        "$n.askEffectiveWithdrawal"
      ]
    },
    {
      "id": "askRemainingCostBasis",
      "op": "math.sub",
      "args": [
        "$in.costBasis",
        "$n.askFromCostBasis"
      ]
    },
    {
      "id": "askRemainingSkjerming",
      "op": "math.sub",
      "args": [
        "$in.unusedSkjerming",
        "$n.askFromSkjerming"
      ]
    },
    {
      "id": "askTotalTaxFreeHeadroom",
      "op": "math.add",
      "args": [
        "$in.costBasis",
        "$in.unusedSkjerming"
      ]
    },
    {
      "id": "askRemainingTaxFreeHeadroom",
      "op": "math.add",
      "args": [
        "$n.askRemainingCostBasis",
        "$n.askRemainingSkjerming"
      ]
    },
    {
      "id": "askFullAccountTaxableRaw",
      "op": "math.sub",
      "args": [
        "$n.askTotalAccountGain",
        "$in.unusedSkjerming"
      ]
    },
    {
      "id": "askFullAccountTaxable",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.askFullAccountTaxableRaw"
      ]
    },
    {
      "id": "askOutsideImmediateTax",
      "op": "math.mulDivRound",
      "args": [
        "$n.askFullAccountTaxable",
        "$p.effectiveRateBps",
        "$p.bpsDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "directIsSale",
      "op": "logic.eq",
      "args": [
        "$in.directKind",
        {
          "literal": "sale"
        }
      ]
    },
    {
      "id": "directEffectiveCostBasis",
      "op": "logic.if",
      "args": [
        "$n.directIsSale",
        "$in.directCostBasis",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "directRawGain",
      "op": "math.sub",
      "args": [
        "$in.directProceeds",
        "$n.directEffectiveCostBasis"
      ]
    },
    {
      "id": "directIsNonNegGain",
      "op": "logic.gte",
      "args": [
        "$n.directRawGain",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "directGainPositive",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.directRawGain"
      ]
    },
    {
      "id": "directUsedSkjermingIfGain",
      "op": "math.min",
      "args": [
        "$n.directGainPositive",
        "$in.directSkjerming"
      ]
    },
    {
      "id": "directUsedSkjerming",
      "op": "logic.if",
      "args": [
        "$n.directIsNonNegGain",
        "$n.directUsedSkjermingIfGain",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "directUnusedSkjermingIfGain",
      "op": "math.sub",
      "args": [
        "$in.directSkjerming",
        "$n.directUsedSkjerming"
      ]
    },
    {
      "id": "directUnusedSkjerming",
      "op": "logic.if",
      "args": [
        "$n.directIsNonNegGain",
        "$n.directUnusedSkjermingIfGain",
        "$in.directSkjerming"
      ]
    },
    {
      "id": "directTaxableGain",
      "op": "math.sub",
      "args": [
        "$n.directGainPositive",
        "$n.directUsedSkjerming"
      ]
    },
    {
      "id": "directGrossedUp",
      "op": "math.mulDivRound",
      "args": [
        "$n.directTaxableGain",
        "$p.oppjusteringNum",
        "$p.oppjusteringDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "directTax",
      "op": "math.mulDivRound",
      "args": [
        "$n.directTaxableGain",
        "$p.effectiveRateBps",
        "$p.bpsDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "directNetCash",
      "op": "math.sub",
      "args": [
        "$in.directProceeds",
        "$n.directTax"
      ]
    },
    {
      "id": "directLossAbs",
      "op": "math.sub",
      "args": [
        "$n.directEffectiveCostBasis",
        "$in.directProceeds"
      ]
    },
    {
      "id": "directDeductibleLoss",
      "op": "logic.if",
      "args": [
        "$n.directIsNonNegGain",
        {
          "int": "0"
        },
        "$n.directLossAbs"
      ]
    },
    {
      "id": "directGrossedUpLoss",
      "op": "math.mulDivRound",
      "args": [
        "$n.directDeductibleLoss",
        "$p.oppjusteringNum",
        "$p.oppjusteringDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "directTaxSavingFromLoss",
      "op": "math.mulDivRound",
      "args": [
        "$n.directDeductibleLoss",
        "$p.effectiveRateBps",
        "$p.bpsDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "isAskMode",
      "op": "logic.eq",
      "args": [
        "$in.mode",
        {
          "literal": "ask"
        }
      ]
    },
    {
      "id": "activeTax",
      "op": "logic.if",
      "args": [
        "$n.isAskMode",
        "$n.askTax",
        "$n.directTax"
      ]
    },
    {
      "id": "activeNetCash",
      "op": "logic.if",
      "args": [
        "$n.isAskMode",
        "$n.askNetCash",
        "$n.directNetCash"
      ]
    },
    {
      "id": "activeTaxableGain",
      "op": "logic.if",
      "args": [
        "$n.isAskMode",
        "$n.askTaxableGain",
        "$n.directTaxableGain"
      ]
    },
    {
      "id": "activeDeductibleLoss",
      "op": "logic.if",
      "args": [
        "$n.isAskMode",
        "$n.askDeductibleLoss",
        "$n.directDeductibleLoss"
      ]
    },
    {
      "id": "activeTaxSavingFromLoss",
      "op": "logic.if",
      "args": [
        "$n.isAskMode",
        "$n.askTaxSavingFromLoss",
        "$n.directTaxSavingFromLoss"
      ]
    }
  ],
  "outputs": [
    {
      "id": "askWithdrawalExceedsValue",
      "ref": "$n.askWithdrawalExceedsValue",
      "type": "boolean"
    },
    {
      "id": "askEffectiveWithdrawal",
      "ref": "$n.askEffectiveWithdrawal",
      "type": "money"
    },
    {
      "id": "askFromCostBasis",
      "ref": "$n.askFromCostBasis",
      "type": "money"
    },
    {
      "id": "askFromSkjerming",
      "ref": "$n.askFromSkjerming",
      "type": "money"
    },
    {
      "id": "askTaxFreeUsed",
      "ref": "$n.askTaxFreeUsed",
      "type": "money"
    },
    {
      "id": "askTaxableGain",
      "ref": "$n.askTaxableGain",
      "type": "money"
    },
    {
      "id": "askGrossedUp",
      "ref": "$n.askGrossedUp",
      "type": "money"
    },
    {
      "id": "askTax",
      "ref": "$n.askTax",
      "type": "money"
    },
    {
      "id": "askNetCash",
      "ref": "$n.askNetCash",
      "type": "money"
    },
    {
      "id": "askTotalAccountGain",
      "ref": "$n.askTotalAccountGain",
      "type": "money"
    },
    {
      "id": "askIsAtLoss",
      "ref": "$n.askIsAtLoss",
      "type": "boolean"
    },
    {
      "id": "askIsFullWithdrawal",
      "ref": "$n.askIsFullWithdrawal",
      "type": "boolean"
    },
    {
      "id": "askDeductibleLoss",
      "ref": "$n.askDeductibleLoss",
      "type": "money"
    },
    {
      "id": "askGrossedUpLoss",
      "ref": "$n.askGrossedUpLoss",
      "type": "money"
    },
    {
      "id": "askTaxSavingFromLoss",
      "ref": "$n.askTaxSavingFromLoss",
      "type": "money"
    },
    {
      "id": "askRemainingValue",
      "ref": "$n.askRemainingValue",
      "type": "money"
    },
    {
      "id": "askRemainingCostBasis",
      "ref": "$n.askRemainingCostBasis",
      "type": "money"
    },
    {
      "id": "askRemainingSkjerming",
      "ref": "$n.askRemainingSkjerming",
      "type": "money"
    },
    {
      "id": "askTotalTaxFreeHeadroom",
      "ref": "$n.askTotalTaxFreeHeadroom",
      "type": "money"
    },
    {
      "id": "askRemainingTaxFreeHeadroom",
      "ref": "$n.askRemainingTaxFreeHeadroom",
      "type": "money"
    },
    {
      "id": "askOutsideImmediateTax",
      "ref": "$n.askOutsideImmediateTax",
      "type": "money"
    },
    {
      "id": "directEffectiveCostBasis",
      "ref": "$n.directEffectiveCostBasis",
      "type": "money"
    },
    {
      "id": "directRawGain",
      "ref": "$n.directRawGain",
      "type": "money"
    },
    {
      "id": "directUsedSkjerming",
      "ref": "$n.directUsedSkjerming",
      "type": "money"
    },
    {
      "id": "directUnusedCarryforwardSkjerming",
      "ref": "$n.directUnusedSkjerming",
      "type": "money"
    },
    {
      "id": "directTaxableGain",
      "ref": "$n.directTaxableGain",
      "type": "money"
    },
    {
      "id": "directGrossedUp",
      "ref": "$n.directGrossedUp",
      "type": "money"
    },
    {
      "id": "directTax",
      "ref": "$n.directTax",
      "type": "money"
    },
    {
      "id": "directNetCash",
      "ref": "$n.directNetCash",
      "type": "money"
    },
    {
      "id": "directDeductibleLoss",
      "ref": "$n.directDeductibleLoss",
      "type": "money"
    },
    {
      "id": "directGrossedUpLoss",
      "ref": "$n.directGrossedUpLoss",
      "type": "money"
    },
    {
      "id": "directTaxSavingFromLoss",
      "ref": "$n.directTaxSavingFromLoss",
      "type": "money"
    },
    {
      "id": "activeTax",
      "ref": "$n.activeTax",
      "type": "money"
    },
    {
      "id": "activeNetCash",
      "ref": "$n.activeNetCash",
      "type": "money"
    },
    {
      "id": "activeTaxableGain",
      "ref": "$n.activeTaxableGain",
      "type": "money"
    },
    {
      "id": "activeDeductibleLoss",
      "ref": "$n.activeDeductibleLoss",
      "type": "money"
    },
    {
      "id": "activeTaxSavingFromLoss",
      "ref": "$n.activeTaxSavingFromLoss",
      "type": "money"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "activeTax",
          "activeNetCash",
          "askTotalTaxFreeHeadroom"
        ]
      },
      {
        "type": "compare"
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "calc",
      "analysis",
      "report"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "NO-ASK-SC1-BELOW-BASIS",
      "NO-ASK-SC2-EXACT-BASIS-SKJERMING",
      "NO-ASK-SC3-TAXABLE-100K",
      "NO-ASK-SC4-WITH-SKJERMING-85K",
      "NO-ASK-SC5-ZERO-WITHDRAWAL",
      "NO-ASK-SAMPLE-380K",
      "NO-ASK-OVER-MARKET-VALUE-CLAMP",
      "NO-ASK-LOSS-PARTIAL-ZERO-DEDUCTION",
      "NO-ASK-LOSS-CLOSURE-DEDUCTION",
      "NO-DIRECT-DIVIDEND-SAMPLE-50K",
      "NO-DIRECT-SALE-LOSS",
      "NO-DIRECT-SALE-GAIN-CONSERVATION"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
