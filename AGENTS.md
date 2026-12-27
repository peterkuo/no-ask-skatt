# no-ask-skatt 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

## 本專案特有需求

- **地區與法規分類**：**(A) 類硬法規地區限定**（`data-region="NO"`，Norway）。綁定挪威 Skatteetaten 個人 Aksjesparekonto (ASK) 與股票／股利稅制（22% alminnelig inntekt × 1.72 oppjusteringsfaktor = 37.84% 有效稅率，扣除 Skjermingsfradrag）。
- **Beta 雙語豁免**：`v001 · Beta` 期採 `[nb, en]` 雙語介面（未支援首選語系依 R001 回退 `en`），`#language` 收進「？」頂端（R127）；摘除 `Beta` 轉正式版前須補齊全 18 語 UI。`tools/directory-names.json` 已填齊全 18 語系在地名稱。
- **法規常數與跨年度警示（R130）**：`calc.js` 導出標準 `LAW_META`（`region: 'NO'`, `taxYear: '2025-2026'`, `reviewDue: '2027-01-15'`, `authority: 'Skatteetaten'`），系統日期跨過 `reviewDue` 時顯示低調黃色警示條 `#lawReviewBanner`，同時維持開放試算；結果區與「？」均具備免責三要素。
- **純運算與離線底線**：金額採整數 øre 運算（`netCashOre + taxOre === effectiveWithdrawalOre`），CSV 匯出附 UTF-8 BOM 與公式注入跳脫（R190），零外部執行期 CDN、零伺服器上傳。
