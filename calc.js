'use strict';

// Norway Aksjesparekonto (ASK) & Share / Dividend Tax Engine
// Effective rate: 22% alminnelig inntekt x 1.72 oppjusteringsfaktor = 37.84% (2025-2026)
// All monetary amounts are stored and calculated in integer ore (1 NOK = 100 ore).

const LAW_META = Object.freeze({
  region: 'NO',
  taxYear: '2025-2026',
  effectiveFrom: '2025-01-01',
  reviewDue: '2027-01-15',
  authority: 'Skatteetaten',
  officialUrl: 'https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/aksjer-og-verdipapirer/aksjesparekonto/'
});

const OPPJUSTERING_NUM = 172;       // 1.72x
const ALMINNELIG_PCT = 22;          // 22%
const EFFECTIVE_RATE_BPS = 3784;    // 37.84% = 3784 / 10000
const MAX_ORE = 10_000_000_000_000; // 100 billion NOK in ore

const SKJERMINGSRENTE_PRESETS = Object.freeze({
  '2024': 3.9,
  '2025': 3.6,
  '2026': 3.6
});

const SAMPLE_STATE = Object.freeze({
  schemaVersion: 1,
  mode: 'ask',
  ask: Object.freeze({
    marketValueOre: 52000000,   // 520,000 NOK
    costBasisOre: 32000000,     // 320,000 NOK
    unusedSkjermingOre: 2850000,// 28,500 NOK
    withdrawalOre: 38000000,    // 380,000 NOK
    closeAccountWithLoss: false
  }),
  direct: Object.freeze({
    kind: 'dividend',           // 'dividend' | 'sale'
    proceedsOre: 5000000,       // 50,000 NOK
    costBasisOre: 0,
    skjermingOre: 420000        // 4,200 NOK
  }),
  estimator: Object.freeze({
    lowestDepositOre: 32000000,
    years: 3,
    ratePct: 3.6
  })
});

function parseIsoUtc(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function isLawReviewDue(now = new Date()) {
  const dueUtc = parseIsoUtc(LAW_META.reviewDue);
  if (dueUtc === null) return false;
  const dateObj = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(dateObj.getTime())) return false;
  const todayUtc = Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate());
  return todayUtc > dueUtc;
}

function clampOre(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_ORE, Math.max(0, Math.round(n)));
}

function parseNokToOre(raw, fallback = 0) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return fallback;
    return clampOre(raw * 100, fallback);
  }
  const cleaned = String(raw ?? '').replace(/(?:nok|kr)/gi, '').replace(/[\s\u00a0]/g, '').trim();
  if (!cleaned) return 0;
  let normalized = cleaned;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  if (hasComma && hasDot) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      normalized = cleaned.replaceAll('.', '').replace(',', '.');
    } else {
      normalized = cleaned.replaceAll(',', '');
    }
  } else if (hasComma) {
    if (/^\d{1,3}(,\d{3})+$/.test(cleaned) || (cleaned.match(/,/g) || []).length > 1) {
      normalized = cleaned.replaceAll(',', '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  } else if (hasDot) {
    if (/^\d{1,3}(\.\d{3})+$/.test(cleaned) || (cleaned.match(/\./g) || []).length > 1) {
      normalized = cleaned.replaceAll('.', '');
    }
  }
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return clampOre(parsed * 100, fallback);
}

function clampYears(val, fallback = 1) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(50, Math.max(1, n));
}

function clampRatePct(val, fallback = 3.6) {
  const cleaned = String(val ?? '').replace('%', '').replace(',', '.').trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(25, Math.round(n * 100) / 100);
}

function normalizeState(input) {
  const src = input && typeof input === 'object' ? input : {};
  const askSrc = src.ask && typeof src.ask === 'object' ? src.ask : {};
  const dirSrc = src.direct && typeof src.direct === 'object' ? src.direct : {};
  const estSrc = src.estimator && typeof src.estimator === 'object' ? src.estimator : {};

  return {
    schemaVersion: 1,
    mode: src.mode === 'direct' ? 'direct' : 'ask',
    ask: {
      marketValueOre: clampOre(askSrc.marketValueOre, SAMPLE_STATE.ask.marketValueOre),
      costBasisOre: clampOre(askSrc.costBasisOre, SAMPLE_STATE.ask.costBasisOre),
      unusedSkjermingOre: clampOre(askSrc.unusedSkjermingOre, SAMPLE_STATE.ask.unusedSkjermingOre),
      withdrawalOre: clampOre(askSrc.withdrawalOre, SAMPLE_STATE.ask.withdrawalOre),
      closeAccountWithLoss: Boolean(askSrc.closeAccountWithLoss)
    },
    direct: {
      kind: dirSrc.kind === 'sale' ? 'sale' : 'dividend',
      proceedsOre: clampOre(dirSrc.proceedsOre, SAMPLE_STATE.direct.proceedsOre),
      costBasisOre: clampOre(dirSrc.costBasisOre, SAMPLE_STATE.direct.costBasisOre),
      skjermingOre: clampOre(dirSrc.skjermingOre, SAMPLE_STATE.direct.skjermingOre)
    },
    estimator: {
      lowestDepositOre: clampOre(estSrc.lowestDepositOre, SAMPLE_STATE.estimator.lowestDepositOre),
      years: clampYears(estSrc.years, SAMPLE_STATE.estimator.years),
      ratePct: clampRatePct(estSrc.ratePct, SAMPLE_STATE.estimator.ratePct)
    }
  };
}

// On ASK, unused skjerming is added to the skjermingsgrunnlag for subsequent years.
function estimateSkjermingOre(lowestDepositOre, years, ratePct) {
  let basis = clampOre(lowestDepositOre, 0);
  const y = clampYears(years, 1);
  const rateBps = Math.round(clampRatePct(ratePct, 3.6) * 100);
  let totalSkjerming = 0;
  for (let i = 0; i < y; i++) {
    const annual = Math.round((basis + totalSkjerming) * rateBps / 10000);
    totalSkjerming = clampOre(totalSkjerming + annual, totalSkjerming);
  }
  return totalSkjerming;
}

function calculateAsk(askInput) {
  const marketValueOre = clampOre(askInput?.marketValueOre, 0);
  const costBasisOre = clampOre(askInput?.costBasisOre, 0);
  const unusedSkjermingOre = clampOre(askInput?.unusedSkjermingOre, 0);
  const requestedWithdrawalOre = clampOre(askInput?.withdrawalOre, 0);
  const closeAccountWithLoss = Boolean(askInput?.closeAccountWithLoss);

  const withdrawalExceedsValue = requestedWithdrawalOre > marketValueOre;
  const effectiveWithdrawalOre = Math.min(requestedWithdrawalOre, marketValueOre);

  // First-in, first-out tax-free order on ASK: (1) cost basis, (2) accumulated skjerming.
  const fromCostBasisOre = Math.min(effectiveWithdrawalOre, costBasisOre);
  const afterCostBasisOre = effectiveWithdrawalOre - fromCostBasisOre;
  const fromSkjermingOre = Math.min(afterCostBasisOre, unusedSkjermingOre);
  const taxFreeUsedOre = fromCostBasisOre + fromSkjermingOre;
  const taxableGainOre = Math.max(0, effectiveWithdrawalOre - taxFreeUsedOre);

  const grossedUpOre = Math.round((taxableGainOre * OPPJUSTERING_NUM) / 100);
  const taxOre = Math.round((taxableGainOre * EFFECTIVE_RATE_BPS) / 10000);
  const netCashOre = effectiveWithdrawalOre - taxOre; // Exact conservation: netCashOre + taxOre === effectiveWithdrawalOre

  const totalAccountGainOre = marketValueOre - costBasisOre;
  const isAtLoss = marketValueOre < costBasisOre;
  const isFullWithdrawal = marketValueOre > 0 && effectiveWithdrawalOre === marketValueOre;

  // Deductible loss is only realized if the entire ASK is closed (opphor) at a net loss.
  const deductibleLossOre = closeAccountWithLoss && isAtLoss && isFullWithdrawal
    ? costBasisOre - marketValueOre
    : 0;
  const grossedUpLossOre = Math.round((deductibleLossOre * OPPJUSTERING_NUM) / 100);
  const taxSavingFromLossOre = Math.round((deductibleLossOre * EFFECTIVE_RATE_BPS) / 10000);

  const remainingValueOre = marketValueOre - effectiveWithdrawalOre;
  const remainingCostBasisOre = costBasisOre - fromCostBasisOre;
  const remainingSkjermingOre = unusedSkjermingOre - fromSkjermingOre;
  const totalTaxFreeHeadroomOre = costBasisOre + unusedSkjermingOre;
  const remainingTaxFreeHeadroomOre = remainingCostBasisOre + remainingSkjermingOre;

  // Rebalancing comparison: tax saved by switching/reinvesting inside ASK vs selling outside ASK.
  const fullAccountTaxableOre = Math.max(0, totalAccountGainOre - unusedSkjermingOre);
  const outsideAskImmediateTaxOre = Math.round((fullAccountTaxableOre * EFFECTIVE_RATE_BPS) / 10000);
  const withdrawalEffectivePct = effectiveWithdrawalOre > 0
    ? (taxOre / effectiveWithdrawalOre) * 100
    : 0;

  return {
    mode: 'ask',
    marketValueOre,
    costBasisOre,
    unusedSkjermingOre,
    requestedWithdrawalOre,
    effectiveWithdrawalOre,
    withdrawalExceedsValue,
    closeAccountWithLoss,
    fromCostBasisOre,
    fromSkjermingOre,
    taxFreeUsedOre,
    taxableGainOre,
    grossedUpOre,
    taxOre,
    netCashOre,
    totalAccountGainOre,
    isAtLoss,
    isFullWithdrawal,
    deductibleLossOre,
    grossedUpLossOre,
    taxSavingFromLossOre,
    remainingValueOre,
    remainingCostBasisOre,
    remainingSkjermingOre,
    totalTaxFreeHeadroomOre,
    remainingTaxFreeHeadroomOre,
    outsideAskImmediateTaxOre,
    withdrawalEffectivePct
  };
}

function calculateDirect(directInput) {
  const kind = directInput?.kind === 'sale' ? 'sale' : 'dividend';
  const proceedsOre = clampOre(directInput?.proceedsOre, 0);
  const costBasisOre = kind === 'dividend' ? 0 : clampOre(directInput?.costBasisOre, 0);
  const skjermingOre = clampOre(directInput?.skjermingOre, 0);

  const rawGainOre = proceedsOre - costBasisOre;
  let usedSkjermingOre = 0;
  let taxableGainOre = 0;
  let grossedUpOre = 0;
  let taxOre = 0;
  let netCashOre = proceedsOre;
  let deductibleLossOre = 0;
  let grossedUpLossOre = 0;
  let taxSavingFromLossOre = 0;

  if (rawGainOre >= 0) {
    usedSkjermingOre = Math.min(rawGainOre, skjermingOre);
    taxableGainOre = rawGainOre - usedSkjermingOre;
    grossedUpOre = Math.round((taxableGainOre * OPPJUSTERING_NUM) / 100);
    taxOre = Math.round((taxableGainOre * EFFECTIVE_RATE_BPS) / 10000);
    netCashOre = proceedsOre - taxOre; // Exact conservation: netCashOre + taxOre === proceedsOre
  } else {
    deductibleLossOre = Math.abs(rawGainOre);
    grossedUpLossOre = Math.round((deductibleLossOre * OPPJUSTERING_NUM) / 100);
    taxSavingFromLossOre = Math.round((deductibleLossOre * EFFECTIVE_RATE_BPS) / 10000);
    netCashOre = proceedsOre;
  }

  const unusedCarryforwardSkjermingOre = rawGainOre >= 0
    ? Math.max(0, skjermingOre - usedSkjermingOre)
    : skjermingOre;

  // What if the exact same dividend or gain occurred inside an ASK without withdrawal?
  const askDeferredTaxOre = taxOre;
  const effectivePct = proceedsOre > 0 ? (taxOre / proceedsOre) * 100 : 0;

  return {
    mode: 'direct',
    kind,
    proceedsOre,
    costBasisOre,
    skjermingOre,
    rawGainOre,
    usedSkjermingOre,
    unusedCarryforwardSkjermingOre,
    taxableGainOre,
    grossedUpOre,
    taxOre,
    netCashOre,
    deductibleLossOre,
    grossedUpLossOre,
    taxSavingFromLossOre,
    askDeferredTaxOre,
    effectivePct
  };
}

function evaluateState(stateInput) {
  const state = normalizeState(stateInput);
  const ask = calculateAsk(state.ask);
  const direct = calculateDirect(state.direct);
  const estimatedSkjermingOre = estimateSkjermingOre(
    state.estimator.lowestDepositOre,
    state.estimator.years,
    state.estimator.ratePct
  );
  return {
    state,
    active: state.mode === 'ask' ? ask : direct,
    ask,
    direct,
    estimatedSkjermingOre
  };
}

function encodeHashState(stateInput) {
  const s = normalizeState(stateInput);
  const params = new URLSearchParams();
  params.set('m', s.mode);
  if (s.mode === 'ask') {
    params.set('mv', String(Math.round(s.ask.marketValueOre / 100)));
    params.set('cb', String(Math.round(s.ask.costBasisOre / 100)));
    params.set('sk', String(Math.round(s.ask.unusedSkjermingOre / 100)));
    params.set('wd', String(Math.round(s.ask.withdrawalOre / 100)));
    if (s.ask.closeAccountWithLoss) params.set('cl', '1');
  } else {
    params.set('dk', s.direct.kind);
    params.set('pr', String(Math.round(s.direct.proceedsOre / 100)));
    params.set('dc', String(Math.round(s.direct.costBasisOre / 100)));
    params.set('ds', String(Math.round(s.direct.skjermingOre / 100)));
  }
  return '#' + params.toString();
}

function decodeHashState(hashStr, fallbackState = SAMPLE_STATE) {
  const raw = String(hashStr || '').replace(/^#/, '').trim();
  if (!raw) return null;
  try {
    const params = new URLSearchParams(raw);
    const mode = params.get('m');
    if (mode !== 'ask' && mode !== 'direct') return null;
    const next = normalizeState(fallbackState);
    next.mode = mode;
    if (mode === 'ask') {
      if (params.has('mv')) next.ask.marketValueOre = parseNokToOre(params.get('mv'), next.ask.marketValueOre);
      if (params.has('cb')) next.ask.costBasisOre = parseNokToOre(params.get('cb'), next.ask.costBasisOre);
      if (params.has('sk')) next.ask.unusedSkjermingOre = parseNokToOre(params.get('sk'), next.ask.unusedSkjermingOre);
      if (params.has('wd')) next.ask.withdrawalOre = parseNokToOre(params.get('wd'), next.ask.withdrawalOre);
      next.ask.closeAccountWithLoss = params.get('cl') === '1';
    } else {
      next.direct.kind = params.get('dk') === 'sale' ? 'sale' : 'dividend';
      if (params.has('pr')) next.direct.proceedsOre = parseNokToOre(params.get('pr'), next.direct.proceedsOre);
      if (params.has('dc')) next.direct.costBasisOre = parseNokToOre(params.get('dc'), next.direct.costBasisOre);
      if (params.has('ds')) next.direct.skjermingOre = parseNokToOre(params.get('ds'), next.direct.skjermingOre);
    }
    return next;
  } catch {
    return null;
  }
}

function csvSafeCell(val) {
  const str = String(val ?? '');
  const escaped = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
  if (/[",\n\r]/.test(escaped)) return '"' + escaped.replaceAll('"', '""') + '"';
  return escaped;
}

function buildCsv(evalResult, labels) {
  const l = labels || {};
  const fmtNok = ore => (ore / 100).toFixed(2);
  const rows = [
    [l.colItem || 'Item', l.colAmount || 'Amount (NOK)', l.colNote || 'Rule / Note'],
    [l.rowRegion || 'Jurisdiction', LAW_META.region, `${LAW_META.authority} (${LAW_META.taxYear})`]
  ];
  if (evalResult.state.mode === 'ask') {
    const a = evalResult.ask;
    rows.push(
      [l.rowMode || 'Mode', 'ASK', 'Aksjesparekonto (Skatteloven § 10-21)'],
      [l.rowMarketVal || 'ASK market value', fmtNok(a.marketValueOre), ''],
      [l.rowCostBasis || 'Cost basis (innskudd)', fmtNok(a.costBasisOre), 'Tax-free first'],
      [l.rowSkjerming || 'Unused skjermingsfradrag', fmtNok(a.unusedSkjermingOre), 'Tax-free second'],
      [l.rowWithdrawal || 'Planned withdrawal', fmtNok(a.effectiveWithdrawalOre), ''],
      [l.rowTaxFreeUsed || 'Tax-free part of withdrawal', fmtNok(a.taxFreeUsedOre), 'Deposits + skjerming'],
      [l.rowTaxableGain || 'Taxable gain', fmtNok(a.taxableGainOre), ''],
      [l.rowGrossedUp || 'Grossed-up base (x1.72)', fmtNok(a.grossedUpOre), 'Oppjusteringsfaktor 1.72'],
      [l.rowTax || 'Estimated tax (37.84%)', fmtNok(a.taxOre), '22% x 1.72 = 37.84%'],
      [l.rowNetCash || 'Net cash after tax', fmtNok(a.netCashOre), '']
    );
    if (a.deductibleLossOre > 0) {
      rows.push(
        [l.rowLoss || 'Deductible loss (ASK closed)', fmtNok(a.deductibleLossOre), 'Opphor av konto'],
        [l.rowTaxSaving || 'Tax deduction value (37.84%)', fmtNok(a.taxSavingFromLossOre), '']
      );
    }
  } else {
    const d = evalResult.direct;
    rows.push(
      [l.rowMode || 'Mode', d.kind === 'dividend' ? 'Dividend (outside ASK)' : 'Share sale (outside ASK)', 'Aksjonærmodellen'],
      [l.rowProceeds || 'Gross proceeds / dividend', fmtNok(d.proceedsOre), ''],
      [l.rowCostBasisDirect || 'Share cost basis', fmtNok(d.costBasisOre), ''],
      [l.rowSkjermingDirect || 'Skjermingsfradrag', fmtNok(d.skjermingOre), ''],
      [l.rowTaxableGain || 'Taxable gain / dividend', fmtNok(d.taxableGainOre), ''],
      [l.rowGrossedUp || 'Grossed-up base (x1.72)', fmtNok(d.grossedUpOre), 'Oppjusteringsfaktor 1.72'],
      [l.rowTax || 'Estimated tax (37.84%)', fmtNok(d.taxOre), '22% x 1.72 = 37.84%'],
      [l.rowNetCash || 'Net cash after tax', fmtNok(d.netCashOre), '']
    );
  }
  return '\uFEFF' + rows.map(r => r.map(csvSafeCell).join(',')).join('\r\n') + '\r\n';
}

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    OPPJUSTERING_NUM,
    ALMINNELIG_PCT,
    EFFECTIVE_RATE_BPS,
    SKJERMINGSRENTE_PRESETS,
    SAMPLE_STATE,
    isLawReviewDue,
    clampOre,
    parseNokToOre,
    normalizeState,
    estimateSkjermingOre,
    calculateAsk,
    calculateDirect,
    evaluateState,
    encodeHashState,
    decodeHashState,
    csvSafeCell,
    buildCsv
  };
}
