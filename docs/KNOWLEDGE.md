# no-ask-skatt 專案知識庫

> 最後壓縮日期：2027-01-01
> 本檔為 `no-ask-skatt` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 為挪威個人投資人與外籍居民提供 100% 本機離線、零上傳的 **Aksjesparekonto (ASK)** 與 **37.84% 股票／股利稅**（`1.72 oppjusteringsfaktor × 22%`）試算工具，秒算先扣成本（`innskutt kapital`）與免稅額度（`skjermingsfradrag`）後的實領淨額與延遲課稅節省。

### 🏛️ 不可動憲法原則
- 歸屬 `(A)` 類硬法規地區限定（`data-region="NO"`），`LAW_META` 須如實標註 `Skatteetaten` 年度來源並於逾期時顯示低調黃條且維持開放試算。
- 金額一律以整數 øre（`1 NOK = 100 øre`）運算，嚴守 `netCashOre + taxOre === effectiveWithdrawalOre` 零尾差守恆。

### 🗣️ 真人關鍵原話摘錄
- 2026-12-27：「真人比評審團更貴。減少真人的介入」——出廠前必先於 AI 內部走完「硬防線全綠 ⇄ 獨立唯讀評審團 2.1（≥ 90 分且零 P0/P1）」閉環。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- 2026-12-27｜**Beta 雙語範圍**：依 `(A)` 類 Beta 豁免採 `[nb, en]` 雙語，未支援首選語系回退 `en`；`tools/directory-names.json` 已先備齊全 18 語在地名稱，摘 `Beta` 轉正式版前須補齊全 18 語 UI。
- 2026-12-27｜**2026 年 Skjermingsrente 預估值**：Skatteetaten 固定於隔年 1 月公布前一年正式 `skjermingsrente`（2024 為 3.9%、2025 為 3.6%）；2026 年暫以 3.6% 作為試算預設並於介面標註「2027 年 1 月公布」，同時支援使用者自行輸入銀行／券商回報的累積 `ubenyttet skjerming` 或自訂利率。
- 2026-12-27｜**ASK 虧損減稅條件**：依挪威 Skatteloven § 10-21，ASK 帳戶於帳面虧損時進行部分提領**不可**認列虧損扣抵，僅於「全額提領並結清註銷帳戶（`opphør av ASK`）」時才觸發 37.84% 虧損減稅；本系統將該例外預設收折於 `<details>` 避免誤導一般提領試算。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策（為何這樣做）
- 2026-12-27｜**單欄輸入格採用空白千分位格式化**｜同時支援 `nb`（逗號小數）與 `en`（句點小數），`<input>` 內改採空白分節（如 `380 000`）並強化 `parseNokToOre` 辨識純千分位群組（`/^\d{1,3}(,\d{3})+$/`、`/^\d{1,3}(\.\d{3})+$/`），避免 `en` 模式逗號千分位被誤當小數點縮水 1,000 倍。
- 2026-12-27｜**手機即時戰報條 `#mobileMiniResult` 置頂**｜`390×844` 首屏中置於分頁列下方、輸入卡上方，確保輸入時鍵盤彈出或頁面高度微調都不會將即時稅額腰斬於首屏底線之外。

### 踩坑與解法（防重踩）
- 2026-12-27｜**`parseNokToOre` 英文千分位逗號縮水 1,000 倍**｜初版直接套用 `lastComma > lastDot` 邏輯，導致 `"380,000"` 在沒有小數點時被轉成 `380.000`（380 kr）。解法：於多組千分位或單一 `d{1,3},d{3}` 群組明確剝除千分位分隔符，並於 `verify.mjs` 加入多格式邊界單元測試 `[promote:family]`。
- 2027-01-01｜**`calculator-kit` 同位取代 3 坑**｜① `checkLawReviewDue` 依 `Europe/Oslo`（UTC+1）判定日期，導致 `2027-01-15T23:59:59Z` 被視為 `2027-01-16`；轉接層 `isLawReviewDue` 顯式傳入 `timeZone: 'UTC'` 維持既有契約。② `descriptor` 的 `maxDagDepth: 32` 無法展開 50 年逐年複利 `skjermingsfradrag`，保留 `BigInt` `divRoundBigInt(..., 'HALF_UP')` 輔助函式並提案增設迴圈原語。③ `origin/main` 的 `#helpShareApp` 使用了 `window.prompt('URL', u)` 觸發 `stability-lint` error；改為 `execCommand('copy')` + Top-layer Toast，並將 `[hidden]` 移出 `@media screen` 解決列印外洩警告。
- 2027-01-01｜**`1.72 × 22%` 直接乘 vs 兩階段捨入**｜整數 NOK 金額兩者恆等（`100k` 皆為 exact integer），僅小數 øre 約 5.4% 差 ±1 øre；採直接 `3784 / 10000`（`HALF_UP`）同時對齊舊引擎與 `LAW-SPEC.md` `# = round2(taxableWithdrawalNok * 0.3784)`，避免二次捨入偏差。
- 2027-01-01｜**`NO-ASK-SKATT-P2-001` 草稿防護升級**｜舊本機候選 IIFE 以 `.replace(',', '.')` 判斷 `#askWithdrawal` 會誤擋 `1,250,000` 與 `380,000.50`；升級為 `parseStrictNokInput` 內建於 `wireNokInput`（涵蓋全 NOK 欄位），負值／空值／畸形輸入保留原輸入字串並顯示 `role="alert"`、隱藏衍生結果、停用分享／列印／CSV，合法群組格式與 `0` 即時恢復。

### 🚫 故意不做／已否決方案
- 2026-12-27｜**不做自動連線抓取 Skatteetaten 或銀行 API**｜嚴守 100% 離線與零上傳隱私底線。

## 📥 第四層：近期討論收件區（待壓縮）

- 2027-01-01｜開工前發現 `origin/main` 已推進至 `v002`（`9b13236`、`0f7fd78`），已先 rebase `docs/LAW-SPEC.md` 至 `origin/main` 再整合 `v002` 本機候選與 `calculator-kit` 產出 `v003`，零覆蓋遠端既有工作。
