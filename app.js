'use strict';

(() => {
  const STORAGE_KEY = 'no-ask-skatt.state.v1';
  const LANG_KEY = 'no-ask-skatt.language';
  const el = id => document.getElementById(id);

  let state = normalizeState(SAMPLE_STATE);
  let activeTab = 'calc';
  let undoSnapshot = null;
  let toastTimer = 0;
  let choice = null;
  const invalidDrafts = new Map(); // inputId -> 'emptyDraftWarn' | 'invalidDraftWarn'
  const ASK_FIELDS = ['askMarketValue', 'askCostBasis', 'askSkjerming', 'askWithdrawal'];
  const DIRECT_FIELDS = ['directProceeds', 'directCostBasis', 'directSkjerming'];
  const RESULT_OUTPUT_SELECTORS = '#mobileMiniResult,#panelAnalysis,#panelReport,#withdrawalWarn';

  function hasActiveDraftError() {
    const activeIds = state.mode === 'ask'
      ? ASK_FIELDS
      : (state.direct.kind === 'sale' ? DIRECT_FIELDS : ['directProceeds', 'directSkjerming']);
    return activeIds.some(id => invalidDrafts.has(id));
  }

  function syncDraftGuardUi() {
    const blocked = hasActiveDraftError();
    document.querySelectorAll(RESULT_OUTPUT_SELECTORS).forEach(node => {
      node.classList.toggle('pending-value', blocked);
    });
    for (const id of ['shareBtn', 'printBtn', 'exportCsvBtn']) {
      const btn = el(id);
      if (btn) btn.disabled = blocked;
    }
    const estBlocked = invalidDrafts.has('estDeposit');
    const estVal = el('estPreviewVal');
    if (estVal) estVal.classList.toggle('pending-value', estBlocked);
    const estBtn = el('applyEstBtn');
    if (estBtn) estBtn.disabled = estBlocked;
  }

  function setFieldDraftError(input, msgKey) {
    if (!input) return;
    const alertId = input.id === 'askWithdrawal' ? 'draftAlert' : `draftAlert-${input.id}`;
    let alertEl = el(alertId);
    if (!msgKey) {
      invalidDrafts.delete(input.id);
      if (alertEl) alertEl.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-errormessage');
      syncDraftGuardUi();
      return;
    }
    invalidDrafts.set(input.id, msgKey);
    if (!alertEl) {
      alertEl = document.createElement('small');
      alertEl.id = alertId;
      alertEl.className = 'draft-alert';
      alertEl.setAttribute('role', 'alert');
      input.insertAdjacentElement('afterend', alertEl);
    }
    alertEl.textContent = '⚠ ' + t(msgKey);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-errormessage', alertId);
    syncDraftGuardUi();
  }

  function clearAllDraftErrors() {
    for (const id of [...invalidDrafts.keys()]) {
      setFieldDraftError(el(id), null);
    }
    syncDraftGuardUi();
  }

  function loadInitialLanguage() {
    try {
      const fromUrl = matchLanguage(new URLSearchParams(location.search).get('lang'));
      if (fromUrl) return fromUrl;
    } catch {}
    try {
      const stored = matchLanguage(localStorage.getItem(LANG_KEY));
      if (stored) return stored;
    } catch {}
    return null;
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function t(key, vars) {
    const dict = messages[currentLang()] || messages.en;
    let str = dict[key] ?? messages.en[key] ?? '';
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  }

  function formatNok(ore, lang = currentLang()) {
    const num = Math.round(ore) / 100;
    const hasOre = Math.abs(Math.round(ore) % 100) !== 0;
    try {
      return new Intl.NumberFormat(lang === 'nb' ? 'nb-NO' : 'en-US', {
        minimumFractionDigits: hasOre ? 2 : 0,
        maximumFractionDigits: 2
      }).format(num) + ' kr';
    } catch {
      return num.toFixed(hasOre ? 2 : 0) + ' kr';
    }
  }

  function formatInputNok(ore, lang = currentLang()) {
    const num = Math.round(ore) / 100;
    const hasOre = Math.abs(Math.round(ore) % 100) !== 0;
    try {
      // Space thousands grouping avoids comma/dot ambiguity while editing across nb and en.
      const formatted = new Intl.NumberFormat('nb-NO', {
        minimumFractionDigits: hasOre ? 2 : 0,
        maximumFractionDigits: 2
      }).format(num);
      return lang === 'en' ? formatted.replace(',', '.') : formatted;
    } catch {
      return String(num);
    }
  }

  function formatPct(pct, lang = currentLang()) {
    const fixed = Number(pct || 0).toFixed(2);
    return (lang === 'nb' ? fixed.replace('.', ',') : fixed) + ' %';
  }

  function loadState() {
    try {
      const hashState = decodeHashState(location.hash, SAMPLE_STATE);
      if (hashState) return hashState;
    } catch {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizeState(SAMPLE_STATE);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return normalizeState(SAMPLE_STATE);
      return normalizeState(parsed);
    } catch {
      return normalizeState(SAMPLE_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function showToast(msg, options = {}) {
    const toast = el('toast');
    const toastText = el('toastText');
    const undoBtn = el('toastUndo');
    if (!toast || !toastText) return;
    clearTimeout(toastTimer);
    toastText.textContent = String(msg ?? '');
    if (options.canUndo && undoBtn) {
      undoBtn.hidden = false;
      toast.classList.add('has-action');
    } else if (undoBtn) {
      undoBtn.hidden = true;
      toast.classList.remove('has-action');
    }
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show', 'has-action');
      if (undoBtn) undoBtn.hidden = true;
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, options.durationMs ?? 2400);
  }

  function syncInputsFromState(forceAll = false) {
    const lang = currentLang();
    const bindField = (id, ore) => {
      const input = el(id);
      if (!input) return;
      if (forceAll || document.activeElement !== input) {
        input.value = formatInputNok(ore, lang);
      }
    };
    bindField('askMarketValue', state.ask.marketValueOre);
    bindField('askCostBasis', state.ask.costBasisOre);
    bindField('askSkjerming', state.ask.unusedSkjermingOre);
    bindField('askWithdrawal', state.ask.withdrawalOre);
    bindField('directProceeds', state.direct.proceedsOre);
    bindField('directCostBasis', state.direct.costBasisOre);
    bindField('directSkjerming', state.direct.skjermingOre);
    bindField('estDeposit', state.estimator.lowestDepositOre);

    const yearsEl = el('estYears');
    if (yearsEl && (forceAll || document.activeElement !== yearsEl)) {
      yearsEl.value = String(state.estimator.years);
    }
    const rateEl = el('estRate');
    if (rateEl && (forceAll || document.activeElement !== rateEl)) {
      rateEl.value = lang === 'nb'
        ? String(state.estimator.ratePct).replace('.', ',')
        : String(state.estimator.ratePct);
    }
    const closeLossEl = el('askCloseLoss');
    if (closeLossEl) closeLossEl.checked = Boolean(state.ask.closeAccountWithLoss);
  }

  function renderLawBanner() {
    const banner = el('lawReviewBanner');
    const textEl = el('lawReviewText');
    if (!banner || !textEl) return;
    const due = isLawReviewDue(new Date());
    banner.hidden = !due;
    if (due) {
      textEl.textContent = t('lawReviewWarn', { reviewDue: LAW_META.reviewDue });
    }
  }

  function renderSteps(rows) {
    const dl = el('stepsList');
    if (!dl) return;
    dl.replaceChildren();
    for (const [label, value] of rows) {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.dir = 'ltr';
      dd.textContent = value;
      row.append(dt, dd);
      dl.append(row);
    }
  }

  function renderReportTable(rows) {
    const tbody = el('reportBody');
    const dateEl = el('reportDateVal');
    if (dateEl) {
      const now = new Date();
      dateEl.textContent = now.toISOString().slice(0, 10);
    }
    if (!tbody) return;
    tbody.replaceChildren();
    for (const { label, value, rule, total } of rows) {
      const tr = document.createElement('tr');
      if (total) tr.className = 'is-total';
      const td1 = document.createElement('td');
      const td2 = document.createElement('td');
      const td3 = document.createElement('td');
      td1.textContent = label;
      td2.className = 'num';
      td2.dir = 'ltr';
      td2.textContent = value;
      td3.textContent = rule;
      tr.append(td1, td2, td3);
      tbody.append(tr);
    }
  }

  function render() {
    const lang = currentLang();
    const res = evaluateState(state);

    el('modeAsk')?.classList.toggle('is-selected', state.mode === 'ask');
    el('modeDirect')?.classList.toggle('is-selected', state.mode === 'direct');
    el('askInputs').hidden = state.mode !== 'ask';
    el('directInputs').hidden = state.mode !== 'direct';
    el('askLossOptionWrap').hidden = state.mode !== 'ask';

    el('kindDividend')?.classList.toggle('is-selected', state.direct.kind === 'dividend');
    el('kindSale')?.classList.toggle('is-selected', state.direct.kind === 'sale');
    el('directCostBasisWrap').hidden = state.direct.kind !== 'sale';

    const estPreview = el('estPreviewVal');
    if (estPreview) estPreview.textContent = formatNok(res.estimatedSkjermingOre, lang);

    const badge = el('statusBadge');
    const warnEl = el('withdrawalWarn');
    const heroTaxTitle = el('heroTaxTitle');
    const heroTaxVal = el('heroTaxVal');
    const heroEffRate = el('heroEffRate');
    const heroNetVal = el('heroNetVal');
    const heroFreeVal = el('heroFreeVal');
    const barWrap = el('compBarWrap');
    const remRow = el('remainingAskRow');
    const compareText = el('compareText');

    if (state.mode === 'ask') {
      const a = res.ask;
      if (warnEl) {
        warnEl.hidden = !a.withdrawalExceedsValue;
        if (a.withdrawalExceedsValue) {
          warnEl.textContent = t('withdrawalClampedWarn', { value: formatNok(a.marketValueOre, lang) });
        }
      }

      if (a.deductibleLossOre > 0) {
        badge.className = 'status-badge is-ok';
        badge.textContent = t('badgeLoss');
        heroTaxTitle.textContent = t('heroLossSaveLabel');
        heroTaxVal.textContent = '+' + formatNok(a.taxSavingFromLossOre, lang);
        heroEffRate.textContent = formatPct(37.84, lang);
        heroNetVal.textContent = formatNok(a.netCashOre, lang);
        heroFreeVal.textContent = formatNok(a.totalTaxFreeHeadroomOre, lang);
        renderSteps([
          [t('stepLossBase'), formatNok(a.deductibleLossOre, lang)],
          [t('stepLossGross'), formatNok(a.grossedUpLossOre, lang)],
          [t('stepLossCredit'), formatNok(a.taxSavingFromLossOre, lang)]
        ]);
      } else {
        if (a.taxOre === 0) {
          badge.className = 'status-badge is-ok';
          badge.textContent = t('badgeTaxFree');
        } else if (a.taxFreeUsedOre > 0) {
          badge.className = 'status-badge is-partial';
          badge.textContent = t('badgePartialTax');
        } else {
          badge.className = 'status-badge is-tax';
          badge.textContent = t('badgeTaxable');
        }
        heroTaxTitle.textContent = t('heroTaxLabel');
        heroTaxVal.textContent = formatNok(a.taxOre, lang);
        heroEffRate.textContent = formatPct(a.withdrawalEffectivePct, lang);
        heroNetVal.textContent = formatNok(a.netCashOre, lang);
        heroFreeVal.textContent = formatNok(a.totalTaxFreeHeadroomOre, lang);
        renderSteps([
          [t('stepFreeBasis'), formatNok(a.fromCostBasisOre, lang)],
          [t('stepFreeSkjerming'), formatNok(a.fromSkjermingOre, lang)],
          [t('stepTaxableGain'), formatNok(a.taxableGainOre, lang)],
          [t('stepGrossedUp'), formatNok(a.grossedUpOre, lang)],
          [t('stepFinalTax'), formatNok(a.taxOre, lang)]
        ]);
      }

      const denom = Math.max(1, a.effectiveWithdrawalOre);
      el('barDeposit').style.width = ((a.fromCostBasisOre / denom) * 100).toFixed(2) + '%';
      el('barSkjerming').style.width = ((a.fromSkjermingOre / denom) * 100).toFixed(2) + '%';
      el('barTaxable').style.width = ((a.taxableGainOre / denom) * 100).toFixed(2) + '%';
      el('legDepositVal').textContent = formatNok(a.fromCostBasisOre, lang);
      el('legSkjermingVal').textContent = formatNok(a.fromSkjermingOre, lang);
      el('legTaxableVal').textContent = formatNok(a.taxableGainOre, lang);
      barWrap.hidden = false;

      remRow.hidden = false;
      el('remValOut').textContent = formatNok(a.remainingValueOre, lang);
      el('remBasisOut').textContent = formatNok(a.remainingCostBasisOre, lang);
      el('remSkjermOut').textContent = formatNok(a.remainingSkjermingOre, lang);

      if (a.isAtLoss && a.deductibleLossOre === 0) {
        compareText.textContent = t('compareLossLocked', {
          loss: formatNok(Math.abs(a.totalAccountGainOre), lang)
        });
      } else {
        compareText.textContent = t('compareAskText', {
          saved: formatNok(a.outsideAskImmediateTaxOre, lang)
        });
      }

      el('miniTaxVal').textContent = a.deductibleLossOre > 0
        ? '+' + formatNok(a.taxSavingFromLossOre, lang)
        : formatNok(a.taxOre, lang);
      el('miniNetVal').textContent = formatNok(a.netCashOre, lang);

      renderReportTable(a.deductibleLossOre > 0
        ? [
            { label: t('askMarketValue'), value: formatNok(a.marketValueOre, lang), rule: 'ASK' },
            { label: t('askCostBasis'), value: formatNok(a.costBasisOre, lang), rule: t('stepFreeBasis') },
            { label: t('askWithdrawal'), value: formatNok(a.effectiveWithdrawalOre, lang), rule: 'Opphør av ASK' },
            { label: t('stepLossBase'), value: formatNok(a.deductibleLossOre, lang), rule: '' },
            { label: t('stepLossGross'), value: formatNok(a.grossedUpLossOre, lang), rule: '× 1.72' },
            { label: t('heroLossSaveLabel'), value: '+' + formatNok(a.taxSavingFromLossOre, lang), rule: '22% (37.84%)', total: true },
            { label: t('heroNetLabel'), value: formatNok(a.netCashOre, lang), rule: '', total: true }
          ]
        : [
            { label: t('askMarketValue'), value: formatNok(a.marketValueOre, lang), rule: 'ASK' },
            { label: t('askCostBasis'), value: formatNok(a.costBasisOre, lang), rule: t('stepFreeBasis') },
            { label: t('askSkjerming'), value: formatNok(a.unusedSkjermingOre, lang), rule: t('stepFreeSkjerming') },
            { label: t('askWithdrawal'), value: formatNok(a.effectiveWithdrawalOre, lang), rule: 'Skatteloven § 10-21' },
            { label: t('stepTaxableGain'), value: formatNok(a.taxableGainOre, lang), rule: '' },
            { label: t('stepGrossedUp'), value: formatNok(a.grossedUpOre, lang), rule: '× 1.72' },
            { label: t('heroTaxLabel'), value: formatNok(a.taxOre, lang), rule: '22% (37.84%)', total: true },
            { label: t('heroNetLabel'), value: formatNok(a.netCashOre, lang), rule: '', total: true }
          ]);
    } else {
      const d = res.direct;
      if (warnEl) warnEl.hidden = true;
      remRow.hidden = true;

      if (d.deductibleLossOre > 0) {
        badge.className = 'status-badge is-ok';
        badge.textContent = t('badgeLoss');
        heroTaxTitle.textContent = t('heroLossSaveLabel');
        heroTaxVal.textContent = '+' + formatNok(d.taxSavingFromLossOre, lang);
        heroEffRate.textContent = formatPct(37.84, lang);
        heroNetVal.textContent = formatNok(d.netCashOre, lang);
        heroFreeVal.textContent = formatNok(d.skjermingOre, lang);
        renderSteps([
          [t('stepLossBase'), formatNok(d.deductibleLossOre, lang)],
          [t('stepLossGross'), formatNok(d.grossedUpLossOre, lang)],
          [t('stepLossCredit'), formatNok(d.taxSavingFromLossOre, lang)]
        ]);
      } else {
        if (d.taxOre === 0) {
          badge.className = 'status-badge is-ok';
          badge.textContent = t('badgeTaxFree');
        } else if (d.usedSkjermingOre > 0) {
          badge.className = 'status-badge is-partial';
          badge.textContent = t('badgePartialTax');
        } else {
          badge.className = 'status-badge is-tax';
          badge.textContent = t('badgeTaxable');
        }
        heroTaxTitle.textContent = t('heroTaxLabel');
        heroTaxVal.textContent = formatNok(d.taxOre, lang);
        heroEffRate.textContent = formatPct(d.effectivePct, lang);
        heroNetVal.textContent = formatNok(d.netCashOre, lang);
        heroFreeVal.textContent = formatNok(d.costBasisOre + d.usedSkjermingOre, lang);
        renderSteps([
          [t('stepFreeBasis'), formatNok(d.costBasisOre, lang)],
          [t('stepFreeSkjerming'), formatNok(d.usedSkjermingOre, lang)],
          [t('stepTaxableGain'), formatNok(d.taxableGainOre, lang)],
          [t('stepGrossedUp'), formatNok(d.grossedUpOre, lang)],
          [t('stepFinalTax'), formatNok(d.taxOre, lang)]
        ]);
      }

      const denom = Math.max(1, d.proceedsOre);
      el('barDeposit').style.width = ((Math.min(d.proceedsOre, d.costBasisOre) / denom) * 100).toFixed(2) + '%';
      el('barSkjerming').style.width = ((d.usedSkjermingOre / denom) * 100).toFixed(2) + '%';
      el('barTaxable').style.width = ((d.taxableGainOre / denom) * 100).toFixed(2) + '%';
      el('legDepositVal').textContent = formatNok(Math.min(d.proceedsOre, d.costBasisOre), lang);
      el('legSkjermingVal').textContent = formatNok(d.usedSkjermingOre, lang);
      el('legTaxableVal').textContent = formatNok(d.taxableGainOre, lang);
      barWrap.hidden = false;

      compareText.textContent = t('compareDirectText', {
        tax: formatNok(d.askDeferredTaxOre, lang)
      });

      el('miniTaxVal').textContent = d.deductibleLossOre > 0
        ? '+' + formatNok(d.taxSavingFromLossOre, lang)
        : formatNok(d.taxOre, lang);
      el('miniNetVal').textContent = formatNok(d.netCashOre, lang);

      const directRows = [
        { label: t('directProceeds'), value: formatNok(d.proceedsOre, lang), rule: d.kind === 'dividend' ? 'Utbytte' : 'Salg' }
      ];
      if (d.kind === 'sale') {
        directRows.push({ label: t('directCostBasis'), value: formatNok(d.costBasisOre, lang), rule: '' });
      }
      if (d.deductibleLossOre > 0) {
        directRows.push(
          { label: t('stepLossBase'), value: formatNok(d.deductibleLossOre, lang), rule: '' },
          { label: t('stepLossGross'), value: formatNok(d.grossedUpLossOre, lang), rule: '× 1.72' },
          { label: t('heroLossSaveLabel'), value: '+' + formatNok(d.taxSavingFromLossOre, lang), rule: '22% (37.84%)', total: true },
          { label: t('heroNetLabel'), value: formatNok(d.netCashOre, lang), rule: '', total: true }
        );
      } else {
        directRows.push(
          { label: t('directSkjerming'), value: formatNok(d.usedSkjermingOre, lang), rule: 'Skjermingsfradrag' },
          { label: t('stepTaxableGain'), value: formatNok(d.taxableGainOre, lang), rule: '' },
          { label: t('stepGrossedUp'), value: formatNok(d.grossedUpOre, lang), rule: '× 1.72' },
          { label: t('heroTaxLabel'), value: formatNok(d.taxOre, lang), rule: '22% (37.84%)', total: true },
          { label: t('heroNetLabel'), value: formatNok(d.netCashOre, lang), rule: '', total: true }
        );
      }
      renderReportTable(directRows);
    }
  }

  function applyLanguage() {
    const lang = currentLang();
    const dict = messages[lang] || messages.en;
    document.documentElement.lang = lang;
    document.documentElement.dir = 'ltr';
    document.title = dict.appTitle + ' · NO';

    const sel = el('language');
    if (sel) {
      if (sel.options[0]) sel.options[0].textContent = dict.auto;
      sel.value = choice || 'auto';
    }

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (dict[key] !== undefined) node.textContent = dict[key];
    }
    for (const node of document.querySelectorAll('[data-text-html]')) {
      const key = node.dataset.textHtml;
      if (dict[key] !== undefined) node.innerHTML = dict[key];
    }

    el('help')?.setAttribute('aria-label', dict.help);
    el('close')?.setAttribute('aria-label', dict.close);

    renderLawBanner();
    syncInputsFromState(true);
    for (const [id, msgKey] of invalidDrafts.entries()) {
      const alertId = id === 'askWithdrawal' ? 'draftAlert' : `draftAlert-${id}`;
      const alertEl = el(alertId);
      if (alertEl) alertEl.textContent = '⚠ ' + t(msgKey);
    }
    syncDraftGuardUi();
    render();
  }

  function switchTab(tab) {
    activeTab = tab;
    const tabs = [
      ['tabCalc', 'panelCalc', 'calc'],
      ['tabAnalysis', 'panelAnalysis', 'analysis'],
      ['tabReport', 'panelReport', 'report']
    ];
    for (const [btnId, panelId, key] of tabs) {
      const on = key === activeTab;
      el(btnId)?.setAttribute('aria-selected', on ? 'true' : 'false');
      el(panelId)?.classList.toggle('is-active', on);
    }
  }

  function applySnapshotWithUndo(nextState, toastMsg) {
    undoSnapshot = normalizeState(state);
    state = normalizeState(nextState);
    clearAllDraftErrors();
    saveState();
    syncInputsFromState(true);
    render();
    showToast(toastMsg, { canUndo: true, durationMs: 3600 });
  }

  function wireEvents() {
    el('tabCalc')?.addEventListener('click', () => switchTab('calc'));
    el('tabAnalysis')?.addEventListener('click', () => switchTab('analysis'));
    el('tabReport')?.addEventListener('click', () => switchTab('report'));

    el('modeAsk')?.addEventListener('click', () => {
      state.mode = 'ask';
      saveState();
      syncDraftGuardUi();
      render();
    });
    el('modeDirect')?.addEventListener('click', () => {
      state.mode = 'direct';
      saveState();
      syncDraftGuardUi();
      render();
    });
    el('kindDividend')?.addEventListener('click', () => {
      state.direct.kind = 'dividend';
      saveState();
      syncDraftGuardUi();
      render();
    });
    el('kindSale')?.addEventListener('click', () => {
      state.direct.kind = 'sale';
      saveState();
      syncDraftGuardUi();
      render();
    });

    const wireNokInput = (id, getter, setter) => {
      const input = el(id);
      if (!input) return;
      input.addEventListener('input', () => {
        const res = parseStrictNokInput(input.value);
        if (res.status !== 'ok') {
          setFieldDraftError(input, res.status === 'missing' ? 'emptyDraftWarn' : 'invalidDraftWarn');
          return;
        }
        setFieldDraftError(input, null);
        setter(res.ore);
        saveState();
        render();
      });
      input.addEventListener('blur', () => {
        const res = parseStrictNokInput(input.value);
        if (res.status !== 'ok') {
          setFieldDraftError(input, res.status === 'missing' ? 'emptyDraftWarn' : 'invalidDraftWarn');
          return;
        }
        setFieldDraftError(input, null);
        input.value = formatInputNok(getter(), currentLang());
      });
    };

    wireNokInput('askMarketValue', () => state.ask.marketValueOre, v => { state.ask.marketValueOre = v; });
    wireNokInput('askCostBasis', () => state.ask.costBasisOre, v => { state.ask.costBasisOre = v; });
    wireNokInput('askSkjerming', () => state.ask.unusedSkjermingOre, v => { state.ask.unusedSkjermingOre = v; });
    wireNokInput('askWithdrawal', () => state.ask.withdrawalOre, v => { state.ask.withdrawalOre = v; });
    wireNokInput('directProceeds', () => state.direct.proceedsOre, v => { state.direct.proceedsOre = v; });
    wireNokInput('directCostBasis', () => state.direct.costBasisOre, v => { state.direct.costBasisOre = v; });
    wireNokInput('directSkjerming', () => state.direct.skjermingOre, v => { state.direct.skjermingOre = v; });
    wireNokInput('estDeposit', () => state.estimator.lowestDepositOre, v => { state.estimator.lowestDepositOre = v; });

    el('estYears')?.addEventListener('input', e => {
      const v = Math.round(Number(e.target.value));
      if (Number.isFinite(v) && v >= 1) {
        state.estimator.years = Math.min(50, v);
        saveState();
        render();
      }
    });
    el('estRate')?.addEventListener('input', e => {
      const cleaned = String(e.target.value).replace('%', '').replace(',', '.').trim();
      const v = Number(cleaned);
      if (Number.isFinite(v) && v >= 0) {
        state.estimator.ratePct = Math.min(25, Math.round(v * 100) / 100);
        saveState();
        render();
      }
    });
    el('askCloseLoss')?.addEventListener('change', e => {
      state.ask.closeAccountWithLoss = Boolean(e.target.checked);
      saveState();
      render();
    });

    el('applyEstBtn')?.addEventListener('click', () => {
      const est = estimateSkjermingOre(
        state.estimator.lowestDepositOre,
        state.estimator.years,
        state.estimator.ratePct
      );
      const next = normalizeState(state);
      if (next.mode === 'ask') next.ask.unusedSkjermingOre = est;
      else next.direct.skjermingOre = est;
      applySnapshotWithUndo(next, t('appliedEstToast', { amount: formatNok(est) }));
    });

    el('presetSampleBtn')?.addEventListener('click', () => {
      const next = normalizeState(SAMPLE_STATE);
      next.mode = state.mode;
      applySnapshotWithUndo(next, t('presetToast'));
    });

    el('presetTaxFreeBtn')?.addEventListener('click', () => {
      const next = normalizeState(state);
      if (next.mode === 'ask') {
        next.ask.withdrawalOre = Math.min(
          next.ask.marketValueOre,
          next.ask.costBasisOre + next.ask.unusedSkjermingOre
        );
      } else {
        next.direct.proceedsOre = next.direct.kind === 'sale'
          ? next.direct.costBasisOre + next.direct.skjermingOre
          : next.direct.skjermingOre;
      }
      applySnapshotWithUndo(next, t('presetToast'));
    });

    el('presetFullExitBtn')?.addEventListener('click', () => {
      const next = normalizeState(state);
      if (next.mode === 'ask') {
        next.ask.withdrawalOre = next.ask.marketValueOre;
      } else {
        next.direct.kind = 'sale';
        next.direct.proceedsOre = 50000000;
        next.direct.costBasisOre = 30000000;
        next.direct.skjermingOre = 2500000;
      }
      applySnapshotWithUndo(next, t('presetToast'));
    });

    el('clearBtn')?.addEventListener('click', () => {
      const next = normalizeState(state);
      if (next.mode === 'ask') {
        next.ask.marketValueOre = 0;
        next.ask.costBasisOre = 0;
        next.ask.unusedSkjermingOre = 0;
        next.ask.withdrawalOre = 0;
        next.ask.closeAccountWithLoss = false;
      } else {
        next.direct.proceedsOre = 0;
        next.direct.costBasisOre = 0;
        next.direct.skjermingOre = 0;
      }
      applySnapshotWithUndo(next, t('clearedToast'));
    });

    el('toastUndo')?.addEventListener('click', () => {
      if (!undoSnapshot) return;
      state = normalizeState(undoSnapshot);
      undoSnapshot = null;
      clearAllDraftErrors();
      saveState();
      syncInputsFromState(true);
      render();
      showToast(t('restoredToast'));
    });

    el('shareBtn')?.addEventListener('click', async () => {
      const lang = currentLang();
      const res = evaluateState(state);
      const hash = encodeHashState(state);
      const url = location.href.split('#')[0] + hash;
      const summary = state.mode === 'ask'
        ? t('shareSummaryAsk', {
            withdrawal: formatNok(res.ask.effectiveWithdrawalOre, lang),
            taxFree: formatNok(res.ask.taxFreeUsedOre, lang),
            tax: formatNok(res.ask.taxOre, lang),
            net: formatNok(res.ask.netCashOre, lang)
          })
        : t('shareSummaryDirect', {
            proceeds: formatNok(res.direct.proceedsOre, lang),
            tax: formatNok(res.direct.taxOre, lang),
            net: formatNok(res.direct.netCashOre, lang)
          });

      if (navigator.share) {
        try {
          await navigator.share({ title: t('appTitle'), text: summary, url });
          showToast(t('shareDone'));
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const payload = `${summary} ${url}`;
      let copied = false;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(payload);
          copied = true;
        } catch {}
      }
      if (!copied) {
        try {
          const ta = document.createElement('textarea');
          ta.value = payload;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.append(ta);
          ta.select();
          copied = document.execCommand('copy');
          ta.remove();
        } catch {}
      }
      showToast(t(copied ? 'shareCopied' : 'shareFailed'));
    });

    el('printBtn')?.addEventListener('click', () => {
      showToast(t('printToast'));
      if (typeof window.print === 'function') window.print();
    });

    el('exportCsvBtn')?.addEventListener('click', () => {
      const res = evaluateState(state);
      const csv = buildCsv(res, {
        colItem: t('reportColDesc'),
        colAmount: t('reportColVal'),
        colNote: t('reportColRule'),
        rowMode: t('modeLabel'),
        rowMarketVal: t('askMarketValue'),
        rowCostBasis: t('askCostBasis'),
        rowSkjerming: t('askSkjerming'),
        rowWithdrawal: t('askWithdrawal'),
        rowTaxFreeUsed: t('heroFreeLabel'),
        rowTaxableGain: t('stepTaxableGain'),
        rowGrossedUp: t('stepGrossedUp'),
        rowTax: t('heroTaxLabel'),
        rowNetCash: t('heroNetLabel'),
        rowProceeds: t('directProceeds'),
        rowCostBasisDirect: t('directCostBasis'),
        rowSkjermingDirect: t('directSkjerming'),
        rowLoss: t('rowLoss'),
        rowTaxSaving: t('rowTaxSaving')
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', 'no-ask-skatt.csv');
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(t('csvExported'));
    });

    const dialog = document.querySelector('dialog');
    el('help')?.addEventListener('click', () => {
      if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
    });
    dialog?.addEventListener('click', e => {
      if (e.target === dialog) dialog.close();
    });

    const langSelect = el('language');
    if (langSelect) {
      langSelect.add(new Option('', 'auto'));
      for (const [code, dict] of Object.entries(messages)) {
        langSelect.add(new Option(dict.name, code));
      }
      langSelect.addEventListener('change', () => {
        choice = langSelect.value === 'auto' ? null : langSelect.value;
        try {
          if (choice) localStorage.setItem(LANG_KEY, choice);
          else localStorage.removeItem(LANG_KEY);
        } catch {}
        applyLanguage();
      });
    }

    el('resetAllBtn')?.addEventListener('click', () => {
      undoSnapshot = normalizeState(state);
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      state = normalizeState(SAMPLE_STATE);
      clearAllDraftErrors();
      syncInputsFromState(true);
      render();
      dialog?.close();
      showToast(t('resetDone'), { canUndo: true, durationMs: 3600 });
    });

    el('fatalRecoverBtn')?.addEventListener('click', () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(LANG_KEY);
      } catch {}
      el('fatalBanner').hidden = true;
      clearAllDraftErrors();
      state = normalizeState(SAMPLE_STATE);
      applyLanguage();
    });

    window.addEventListener('hashchange', () => {
      const next = decodeHashState(location.hash, state);
      if (next) {
        state = next;
        clearAllDraftErrors();
        saveState();
        syncInputsFromState(true);
        render();
      }
    });
  }

  function init() {
    const verEl = el('version');
    if (verEl && typeof RELEASE !== 'undefined') verEl.textContent = RELEASE;
    choice = loadInitialLanguage();
    state = loadState();
    wireEvents();
    applyLanguage();
  }

  window.addEventListener('error', () => {
    const b = el('fatalBanner');
    if (b) b.hidden = false;
  });

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(u);
        copied = true;
      }
    } catch {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = u;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.append(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    const toast = document.getElementById('toast');
    const toastText = document.getElementById('toastText');
    const dict = (typeof messages !== 'undefined' && (messages[document.documentElement.lang] || messages.en)) || {};
    if (toast && toastText) {
      toastText.textContent = copied ? (dict.shareCopied || 'Copied.') : (dict.shareFailed || 'Copy unavailable.');
      if (typeof toast.showPopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
        try { toast.showPopover(); } catch {}
      }
      toast.classList.add('show');
      setTimeout(() => {
        toast.classList.remove('show');
        if (typeof toast.hidePopover === 'function') {
          try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
        }
      }, 2400);
    }
  });
})();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  function getFields() {
    var form = document.querySelector('main form') || document.querySelector('form') || document.querySelector('main') || document.body;
    if (!form) return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = v.closest('.kpi, .kpi-card, .metric, div');
      var lblEl = card ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1) {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = /^https?:$/.test(location.protocol);
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = document.documentElement.lang || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn) return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      btn.disabled = !!copyBtn.disabled;
      new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
        .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (navigator.share) {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      area.focus();
      area.select();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(initShareResult, 0); });
  else setTimeout(initShareResult, 0);
})();
