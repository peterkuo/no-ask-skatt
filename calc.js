'use strict';

// Norway Aksjesparekonto (ASK) & Share / Dividend Tax Engine Adapter
// Single-source-of-truth adapter over calculator-kit (calc-kit.js + calc-descriptor.js).
// Effective rate: 22% alminnelig inntekt x 1.72 oppjusteringsfaktor = 37.84% (2025-2026)
// All monetary amounts are stored and calculated in integer ore (1 NOK = 100 ore).

const _CK = (typeof module !== 'undefined' && module.exports)
  ? require('./calc-kit.js')
  : globalThis.CalculatorKit;

const _DESC = (typeof module !== 'undefined' && module.exports)
  ? require('./calc-descriptor.js')
  : globalThis.CalculatorDescriptor;

if (!_CK || !_DESC) {
  throw new Error('no-ask-skatt: calc-kit.js and calc-descriptor.js must be loaded before calc.js');
}

const _ENGINE = _CK.createCalculatorEngine(_DESC);
const _EVAL_DATE = '2026-06-01';

const LAW_META = Object.freeze({
  region: _DESC.LAW_META.region,
  taxYear: _DESC.LAW_META.taxYear,
  effectiveFrom: _DESC.LAW_META.effectiveFrom,
  reviewDue: _DESC.LAW_META.reviewDue,
  authority: _DESC.LAW_META.authority,
  officialUrl: _DESC.LAW_META.officialUrl
});

const OPPJUSTERING_NUM = 172;       // 1.72x
const ALMINNELIG_PCT = 22;          // 22%
const EFFECTIVE_RATE_BPS = 3784;    // 37.84% = 3784 / 10000
const MAX_ORE = 10_000_000_000_000; // 100 billion NOK in ore
const _MAX_ORE_BIG = BigInt(MAX_ORE);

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

function isLawReviewDue(now = new Date()) {
  const dateObj = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(dateObj.getTime())) return false;
  return _CK.checkLawReviewDue({ ...LAW_META, timeZone: 'UTC' }, dateObj).due;
}

function clampOre(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_ORE, Math.max(0, Math.round(n)));
}

function _oreToMajorDecimal(ore) {
  return _CK.formatMinorToDecimalString(BigInt(clampOre(ore, 0)), 2, '.');
}

function _bigToSafeOre(val) {
  return _CK.toSafeIntegerOrThrow(typeof val === 'bigint' ? val : BigInt(val));
}

function parseStrictNokInput(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return { status: 'invalid', ore: null, reason: 'not-finite' };
    if (raw < 0) return { status: 'invalid', ore: null, reason: 'negative-not-allowed' };
    let minor;
    try {
      minor = _CK.roundMajorNumberToMinorBigInt(raw, 2, 'HALF_UP');
    } catch {
      return { status: 'invalid', ore: null, reason: 'out-of-range' };
    }
    if (minor > _MAX_ORE_BIG) return { status: 'outOfRange', ore: null, reason: 'above-max' };
    return { status: 'ok', ore: Number(minor), reason: null };
  }
  const stripped = String(raw ?? '')
    .replace(/[０-９]/g, c => String(c.charCodeAt(0) - 65296))
    .replace(/(?:nok|kr)/gi, '')
    .trim();
  if (!stripped) return { status: 'missing', ore: null, reason: 'empty' };
  if (/^[－−-]|[\u2212]/.test(stripped)) {
    return { status: 'invalid', ore: null, reason: 'negative-not-allowed' };
  }
  if (/[eE+]/.test(stripped)) {
    return { status: 'invalid', ore: null, reason: 'forbidden-symbol' };
  }

  // Collapse internal spaces for mixed separator detection while preserving valid space grouping
  const compact = stripped.replace(/[\s\u00a0\u202f]+/g, ' ');
  const hasComma = compact.includes(',');
  const hasDot = compact.includes('.');
  let canonical = compact;

  if (hasComma && hasDot) {
    const lastDot = compact.lastIndexOf('.');
    const lastComma = compact.lastIndexOf(',');
    if (lastComma > lastDot) {
      // European format: 1.250.000,50
      if (/\s/.test(compact)) return { status: 'invalid', ore: null, reason: 'mixed-group-separators' };
      const [intPart, fracPart] = compact.split(',');
      if (compact.split(',').length > 2) return { status: 'invalid', ore: null, reason: 'multiple-decimals' };
      const chunks = intPart.split('.');
      if (!/^[1-9]\d{0,2}$/.test(chunks[0]) || !chunks.slice(1).every(c => /^\d{3}$/.test(c))) {
        return { status: 'invalid', ore: null, reason: 'malformed-grouping' };
      }
      canonical = chunks.join('') + '.' + fracPart;
    } else {
      // English format: 1,250,000.50
      if (/\s/.test(compact)) return { status: 'invalid', ore: null, reason: 'mixed-group-separators' };
      canonical = compact;
    }
  } else if (hasComma) {
    const commaCount = (compact.match(/,/g) || []).length;
    if (/^\d{1,3}(,\d{3})+$/.test(compact) || (commaCount > 1 && !/\s/.test(compact))) {
      // Comma thousands grouping: 380,000 or 1,250,000 (defer strict group check to calculator-kit)
      canonical = compact;
    } else if (commaCount === 1) {
      // Norwegian decimal comma: 380 000,50 or 12,5
      canonical = compact.replace(',', '.');
    } else {
      return { status: 'invalid', ore: null, reason: 'malformed-grouping' };
    }
  } else if (hasDot) {
    const dotCount = (compact.match(/\./g) || []).length;
    if (/^\d{1,3}(\.\d{3})+$/.test(compact) && !/\s/.test(compact)) {
      // Norwegian dot thousands grouping: 380.000 or 1.250.000
      canonical = compact.replaceAll('.', '');
    } else if (dotCount > 1) {
      return { status: 'invalid', ore: null, reason: 'malformed-grouping' };
    }
  }

  const parsed = _CK.parseStrictInputNumber(canonical, {
    digits: 2,
    decimal: '.',
    group: ',',
    allowGrouping: true,
    allowSpaceGrouping: true,
    signed: false,
    min: 0n,
    max: _MAX_ORE_BIG
  });
  if (parsed.status !== 'ok') {
    return { status: parsed.status, ore: null, reason: parsed.reason };
  }
  return { status: 'ok', ore: Number(parsed.value), reason: null };
}

function parseNokToOre(raw, fallback = 0) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return fallback;
    return clampOre(raw * 100, fallback);
  }
  const cleaned = String(raw ?? '').replace(/(?:nok|kr)/gi, '').replace(/[\s\u00a0]/g, '').trim();
  if (!cleaned) return 0;
  const strict = parseStrictNokInput(raw);
  if (strict.status === 'ok') return strict.ore;
  if (strict.status === 'outOfRange' && strict.reason === 'above-max') return MAX_ORE;
  return fallback;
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

// Auxiliary multi-year compounding helper (up to 50 yrs, exceeds calculator-kit maxDagDepth 32).
// Uses exact integer øre BigInt HALF_UP rounding matching Skatteloven § 10-21 compounding rule.
function estimateSkjermingOre(lowestDepositOre, years, ratePct) {
  const basis = BigInt(clampOre(lowestDepositOre, 0));
  const y = clampYears(years, 1);
  const rateBps = BigInt(Math.round(clampRatePct(ratePct, 3.6) * 100));
  let totalSkjerming = 0n;
  for (let i = 0; i < y; i++) {
    const annual = _CK.divRoundBigInt((basis + totalSkjerming) * rateBps, 10000n, 'HALF_UP');
    const next = totalSkjerming + annual;
    totalSkjerming = next > _MAX_ORE_BIG ? _MAX_ORE_BIG : next;
  }
  return Number(totalSkjerming);
}

function _evaluateViaKit(askInput, directInput, mode) {
  const res = _ENGINE.evaluate({
    mode: mode === 'direct' ? 'direct' : 'ask',
    marketValue: _oreToMajorDecimal(askInput?.marketValueOre ?? 0),
    costBasis: _oreToMajorDecimal(askInput?.costBasisOre ?? 0),
    unusedSkjerming: _oreToMajorDecimal(askInput?.unusedSkjermingOre ?? 0),
    withdrawal: _oreToMajorDecimal(askInput?.withdrawalOre ?? 0),
    closeAccountWithLoss: Boolean(askInput?.closeAccountWithLoss),
    directKind: directInput?.kind === 'sale' ? 'sale' : 'dividend',
    directProceeds: _oreToMajorDecimal(directInput?.proceedsOre ?? 0),
    directCostBasis: _oreToMajorDecimal(directInput?.costBasisOre ?? 0),
    directSkjerming: _oreToMajorDecimal(directInput?.skjermingOre ?? 0)
  }, { evaluationDate: _EVAL_DATE });

  if (!res || !res.actionsAllowed || !res.snapshot) {
    throw new Error(`calculator-kit evaluation failed: ${res?.reason || 'unknown'}`);
  }
  return res.snapshot.outputs;
}

function calculateAsk(askInput) {
  const marketValueOre = clampOre(askInput?.marketValueOre, 0);
  const costBasisOre = clampOre(askInput?.costBasisOre, 0);
  const unusedSkjermingOre = clampOre(askInput?.unusedSkjermingOre, 0);
  const requestedWithdrawalOre = clampOre(askInput?.withdrawalOre, 0);
  const closeAccountWithLoss = Boolean(askInput?.closeAccountWithLoss);

  const out = _evaluateViaKit(
    { marketValueOre, costBasisOre, unusedSkjermingOre, withdrawalOre: requestedWithdrawalOre, closeAccountWithLoss },
    SAMPLE_STATE.direct,
    'ask'
  );

  const effectiveWithdrawalOre = _bigToSafeOre(out.askEffectiveWithdrawal);
  const taxOre = _bigToSafeOre(out.askTax);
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
    withdrawalExceedsValue: Boolean(out.askWithdrawalExceedsValue),
    closeAccountWithLoss,
    fromCostBasisOre: _bigToSafeOre(out.askFromCostBasis),
    fromSkjermingOre: _bigToSafeOre(out.askFromSkjerming),
    taxFreeUsedOre: _bigToSafeOre(out.askTaxFreeUsed),
    taxableGainOre: _bigToSafeOre(out.askTaxableGain),
    grossedUpOre: _bigToSafeOre(out.askGrossedUp),
    taxOre,
    netCashOre: _bigToSafeOre(out.askNetCash),
    totalAccountGainOre: _bigToSafeOre(out.askTotalAccountGain),
    isAtLoss: Boolean(out.askIsAtLoss),
    isFullWithdrawal: Boolean(out.askIsFullWithdrawal),
    deductibleLossOre: _bigToSafeOre(out.askDeductibleLoss),
    grossedUpLossOre: _bigToSafeOre(out.askGrossedUpLoss),
    taxSavingFromLossOre: _bigToSafeOre(out.askTaxSavingFromLoss),
    remainingValueOre: _bigToSafeOre(out.askRemainingValue),
    remainingCostBasisOre: _bigToSafeOre(out.askRemainingCostBasis),
    remainingSkjermingOre: _bigToSafeOre(out.askRemainingSkjerming),
    totalTaxFreeHeadroomOre: _bigToSafeOre(out.askTotalTaxFreeHeadroom),
    remainingTaxFreeHeadroomOre: _bigToSafeOre(out.askRemainingTaxFreeHeadroom),
    outsideAskImmediateTaxOre: _bigToSafeOre(out.askOutsideImmediateTax),
    withdrawalEffectivePct
  };
}

function calculateDirect(directInput) {
  const kind = directInput?.kind === 'sale' ? 'sale' : 'dividend';
  const proceedsOre = clampOre(directInput?.proceedsOre, 0);
  const costBasisOre = kind === 'dividend' ? 0 : clampOre(directInput?.costBasisOre, 0);
  const skjermingOre = clampOre(directInput?.skjermingOre, 0);

  const out = _evaluateViaKit(
    SAMPLE_STATE.ask,
    { kind, proceedsOre, costBasisOre, skjermingOre },
    'direct'
  );

  const taxOre = _bigToSafeOre(out.directTax);
  const effectivePct = proceedsOre > 0 ? (taxOre / proceedsOre) * 100 : 0;

  return {
    mode: 'direct',
    kind,
    proceedsOre,
    costBasisOre: _bigToSafeOre(out.directEffectiveCostBasis),
    skjermingOre,
    rawGainOre: _bigToSafeOre(out.directRawGain),
    usedSkjermingOre: _bigToSafeOre(out.directUsedSkjerming),
    unusedCarryforwardSkjermingOre: _bigToSafeOre(out.directUnusedCarryforwardSkjerming),
    taxableGainOre: _bigToSafeOre(out.directTaxableGain),
    grossedUpOre: _bigToSafeOre(out.directGrossedUp),
    taxOre,
    netCashOre: _bigToSafeOre(out.directNetCash),
    deductibleLossOre: _bigToSafeOre(out.directDeductibleLoss),
    grossedUpLossOre: _bigToSafeOre(out.directGrossedUpLoss),
    taxSavingFromLossOre: _bigToSafeOre(out.directTaxSavingFromLoss),
    askDeferredTaxOre: taxOre,
    effectivePct
  };
}

function evaluateState(stateInput) {
  const state = normalizeState(stateInput);
  const out = _evaluateViaKit(state.ask, state.direct, state.mode);

  const askEffectiveWithdrawalOre = _bigToSafeOre(out.askEffectiveWithdrawal);
  const askTaxOre = _bigToSafeOre(out.askTax);
  const ask = {
    mode: 'ask',
    marketValueOre: state.ask.marketValueOre,
    costBasisOre: state.ask.costBasisOre,
    unusedSkjermingOre: state.ask.unusedSkjermingOre,
    requestedWithdrawalOre: state.ask.withdrawalOre,
    effectiveWithdrawalOre: askEffectiveWithdrawalOre,
    withdrawalExceedsValue: Boolean(out.askWithdrawalExceedsValue),
    closeAccountWithLoss: state.ask.closeAccountWithLoss,
    fromCostBasisOre: _bigToSafeOre(out.askFromCostBasis),
    fromSkjermingOre: _bigToSafeOre(out.askFromSkjerming),
    taxFreeUsedOre: _bigToSafeOre(out.askTaxFreeUsed),
    taxableGainOre: _bigToSafeOre(out.askTaxableGain),
    grossedUpOre: _bigToSafeOre(out.askGrossedUp),
    taxOre: askTaxOre,
    netCashOre: _bigToSafeOre(out.askNetCash),
    totalAccountGainOre: _bigToSafeOre(out.askTotalAccountGain),
    isAtLoss: Boolean(out.askIsAtLoss),
    isFullWithdrawal: Boolean(out.askIsFullWithdrawal),
    deductibleLossOre: _bigToSafeOre(out.askDeductibleLoss),
    grossedUpLossOre: _bigToSafeOre(out.askGrossedUpLoss),
    taxSavingFromLossOre: _bigToSafeOre(out.askTaxSavingFromLoss),
    remainingValueOre: _bigToSafeOre(out.askRemainingValue),
    remainingCostBasisOre: _bigToSafeOre(out.askRemainingCostBasis),
    remainingSkjermingOre: _bigToSafeOre(out.askRemainingSkjerming),
    totalTaxFreeHeadroomOre: _bigToSafeOre(out.askTotalTaxFreeHeadroom),
    remainingTaxFreeHeadroomOre: _bigToSafeOre(out.askRemainingTaxFreeHeadroom),
    outsideAskImmediateTaxOre: _bigToSafeOre(out.askOutsideImmediateTax),
    withdrawalEffectivePct: askEffectiveWithdrawalOre > 0 ? (askTaxOre / askEffectiveWithdrawalOre) * 100 : 0
  };

  const directTaxOre = _bigToSafeOre(out.directTax);
  const direct = {
    mode: 'direct',
    kind: state.direct.kind,
    proceedsOre: state.direct.proceedsOre,
    costBasisOre: _bigToSafeOre(out.directEffectiveCostBasis),
    skjermingOre: state.direct.skjermingOre,
    rawGainOre: _bigToSafeOre(out.directRawGain),
    usedSkjermingOre: _bigToSafeOre(out.directUsedSkjerming),
    unusedCarryforwardSkjermingOre: _bigToSafeOre(out.directUnusedCarryforwardSkjerming),
    taxableGainOre: _bigToSafeOre(out.directTaxableGain),
    grossedUpOre: _bigToSafeOre(out.directGrossedUp),
    taxOre: directTaxOre,
    netCashOre: _bigToSafeOre(out.directNetCash),
    deductibleLossOre: _bigToSafeOre(out.directDeductibleLoss),
    grossedUpLossOre: _bigToSafeOre(out.directGrossedUpLoss),
    taxSavingFromLossOre: _bigToSafeOre(out.directTaxSavingFromLoss),
    askDeferredTaxOre: directTaxOre,
    effectivePct: state.direct.proceedsOre > 0 ? (directTaxOre / state.direct.proceedsOre) * 100 : 0
  };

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
  return _CK.formatCsvCell({ kind: 'text', value: String(val ?? '') });
}

function buildCsv(evalResult, labels) {
  const l = labels || {};
  const numCell = ore => ({ kind: 'validated-number', minor: BigInt(clampOre(ore, 0)), digits: 2 });
  const rows = [
    [l.colItem || 'Item', l.colAmount || 'Amount (NOK)', l.colNote || 'Rule / Note'],
    [l.rowRegion || 'Jurisdiction', LAW_META.region, `${LAW_META.authority} (${LAW_META.taxYear})`]
  ];
  if (evalResult.state.mode === 'ask') {
    const a = evalResult.ask;
    rows.push(
      [l.rowMode || 'Mode', 'ASK', 'Aksjesparekonto (Skatteloven § 10-21)'],
      [l.rowMarketVal || 'ASK market value', numCell(a.marketValueOre), ''],
      [l.rowCostBasis || 'Cost basis (innskudd)', numCell(a.costBasisOre), 'Tax-free first'],
      [l.rowSkjerming || 'Unused skjermingsfradrag', numCell(a.unusedSkjermingOre), 'Tax-free second'],
      [l.rowWithdrawal || 'Planned withdrawal', numCell(a.effectiveWithdrawalOre), ''],
      [l.rowTaxFreeUsed || 'Tax-free part of withdrawal', numCell(a.taxFreeUsedOre), 'Deposits + skjerming'],
      [l.rowTaxableGain || 'Taxable gain', numCell(a.taxableGainOre), ''],
      [l.rowGrossedUp || 'Grossed-up base (x1.72)', numCell(a.grossedUpOre), 'Oppjusteringsfaktor 1.72'],
      [l.rowTax || 'Estimated tax (37.84%)', numCell(a.taxOre), '22% x 1.72 = 37.84%'],
      [l.rowNetCash || 'Net cash after tax', numCell(a.netCashOre), '']
    );
    if (a.deductibleLossOre > 0) {
      rows.push(
        [l.rowLoss || 'Deductible loss (ASK closed)', numCell(a.deductibleLossOre), 'Opphor av konto'],
        [l.rowTaxSaving || 'Tax deduction value (37.84%)', numCell(a.taxSavingFromLossOre), '']
      );
    }
  } else {
    const d = evalResult.direct;
    rows.push(
      [l.rowMode || 'Mode', d.kind === 'dividend' ? 'Dividend (outside ASK)' : 'Share sale (outside ASK)', 'Aksjonærmodellen'],
      [l.rowProceeds || 'Gross proceeds / dividend', numCell(d.proceedsOre), ''],
      [l.rowCostBasisDirect || 'Share cost basis', numCell(d.costBasisOre), ''],
      [l.rowSkjermingDirect || 'Skjermingsfradrag', numCell(d.skjermingOre), ''],
      [l.rowTaxableGain || 'Taxable gain / dividend', numCell(d.taxableGainOre), ''],
      [l.rowGrossedUp || 'Grossed-up base (x1.72)', numCell(d.grossedUpOre), 'Oppjusteringsfaktor 1.72'],
      [l.rowTax || 'Estimated tax (37.84%)', numCell(d.taxOre), '22% x 1.72 = 37.84%'],
      [l.rowNetCash || 'Net cash after tax', numCell(d.netCashOre), '']
    );
  }
  return _CK.serializeCsvWithBom(rows);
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
    parseStrictNokInput,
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
