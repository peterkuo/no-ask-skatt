# no-ask-skatt 接手紀錄

## 專案定位與分類

- **類別與地區**：**(A) 類硬法規地區限定 App**，`data-region="NO"`（Norway／挪威）
- **顯示名稱**：`NO ASK & 37.84% Share Tax`（挪威 ASK 帳戶與 37.84% 股利稅）
- **目前版號**：`v003 · Beta`（`version.js` 為 `v003`，頁首純文字 `v003 · Beta by TaiOne`）
- **計算引擎**：**`calculator-kit` v1.1.0 同位取代完成**（單一真相來源 `tools/calculator-kit/descriptor.json` → `calc-descriptor.js` + `calc-kit.js`，`calc.js` 轉為薄轉接層；16 項編譯產物與 `calculator-kit.lock.json` 位元組完全一致）。
- **核心法規依據**：`docs/LAW-SPEC.md`（`R0-VERIFIED`）與 `descriptor.json` `LAW_META`：`region: 'NO'`, `taxYear: '2025-2026'`, `effectiveFrom: '2025-01-01'`, `reviewDue: '2027-01-15'`, `authority: 'Skatteetaten'`, `officialUrl: 'https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/aksjer-og-verdipapirer/om/aksjesparekonto-ask/'`（Skatteloven § 10-21：先扣成本與 Skjermingsfradrag，超過部分採 `1.72 oppjusteringsfaktor × 22% = 37.84%`）。
- **發布狀態**：已完成 `v003` 同位取代、三方對拍、硬防線驗證、雙端截圖自評，推送 `origin/main` 並投遞 `directory-queue`。

## Parity Matrix（零功能閹割核對）

| ID | 功能／賣點 | 狀態 | 備註 |
|---|---|---|---|
| NO-01 | ASK 先扣成本再扣 Skjerming（FIFO 免稅順序） | `preserved` | 全數由 `calculator-kit` DAG 執行 |
| NO-02 | `1.72 × 22% = 37.84%` 有效稅率（`HALF_UP` 整數 øre） | `preserved` | 與 `LAW-SPEC.md` 及整數 NOK 逐位一致；小數 øre 採直接 `3784/10000` 避免二次捨入偏差 |
| NO-03 | `netCashOre + taxOre === effectiveWithdrawalOre` 守恆 | `preserved` | 10,000 次不變量驗證 0 失敗 |
| NO-04 | 超出市值提領夾限與 `#withdrawalWarn` 警示 | `preserved` | 保留原警告文案與行為 |
| NO-05 | ASK 虧損部分提領 0 扣抵／全額結清註銷 (`opphør`) 37.84% 扣抵 | `preserved` | 由 DAG `askLossEligible` 嚴格把關 |
| NO-06 | 剩餘市值／成本／Skjerming 與免稅額度 | `preserved` | 由 DAG 輸出 |
| NO-07 | ASK vs. 一般帳戶遞延稅額對照 | `preserved` | 由 DAG 輸出 |
| NO-08 | 帳戶外部股利／單股買賣（`dividend` / `sale`）、結轉與虧損 | `preserved` | 由 DAG 輸出 |
| NO-09 | 多年度 Skjerming 複利試算器（1–50 年、0–25%） | `preserved` | `calculator-kit` `maxDagDepth: 32` 尚無迴圈原語，保留 `BigInt` 精確輔助函式於 `calc.js`（已 `audit.mjs submit` 提案） |
| NO-10 | `LAW_META` 與逾期低調黃條 `#lawReviewBanner` | `preserved` | 維持 `reviewDue: 2027-01-15`，未因換代順延 |
| NO-11 | `[nb, en]` Beta 雙語介面與 18 語 `directory-names.json` | `preserved` | 新增 `invalidDraftWarn` / `emptyDraftWarn`，保留 `shareApp` |
| NO-12 | `#fragment` 分享連結與 `#helpShareApp`（「？」底部） | `improved` | 承接 `origin/main` `9b13236` `#helpShareApp`，移除 `window.prompt()` 改為 `execCommand('copy')` + Top-layer Toast，消除 `stability-lint` error |
| NO-13 | 儲存鍵 `no-ask-skatt.state.v1` / `no-ask-skatt.language` 無損續用 | `preserved` | 通過升級→修改→回退→再升級演練與損毀 v2 保護測試 |
| NO-14 | A4 列印與 CSV BOM／公式跳脫匯出（R190） | `improved` | 將 `[hidden] { display: none !important; }` 移出 `@media screen`，修復 `css-print-hidden-guard` 警告 |
| NO-15 | `NO-ASK-SKATT-P2-001` 負值／無效／空值草稿防護 | `improved` | 承接 `v002` 本機候選並升級至所有 NOK 欄位：拒收 `-1`、`−1`、空值與畸形千分位（不再靜默回彈舊值），保留 `1,250,000`／`380,000.50`／`380 000,50 kr`／`380.000`／`0` 與超額提示；無效時隱藏結果並停用分享／列印／CSV，按預設／清除／復原即恢復 |
| NO-16 | 離線單檔 `offline.html`、`sw.js` 雙快取、版本歷史 | `preserved` | `calc-kit.js` / `calc-descriptor.js` 已納入 `sw.js` 預快取與 `offline.html` 內嵌 |

## v003 驗收與評審團 2.1 紀錄（2027-01-01）

- **R0 法規書閘門**：`node tools/check-law-spec.mjs no-ask-skatt --require-r0-verified` → `ok: true`（`R0-VERIFIED`，0 error / 0 warn）。
- **三方對拍（舊引擎 × 新 `calculator-kit` 引擎 × 獨立 Oracle）**：
  - `2,500 / 2,500` 通過（含 12 組獨立 Oracle 驗證、10,000 次不變量驗證），`0 regressions`、`0 bothWrong`、`0 unresolved`、`0 invariantFailures`。
  - 試算器複利輔助函式 `1,050 / 1,050` 組 `0 diffs`；7 組挪威規則突變（費率漂移、跳過 Skjerming、部分提領誤給虧損、負值放行、移除夾限、2027 舊表 fallback、CSV 未跳脫）全數攔截；雙向回退演練 `ok` 與損毀 v2 保留 `corrupt-v2-preserved`。
- **硬防線**：
  - `node tools/prepare-preview.mjs`：`Preview v003`
  - `node --test tools/verify.mjs`：20/20 Pass
  - `node tools/verify-calc-app.mjs no-ask-skatt --require-law-spec --smoke`：`ok: true`（12 oracles、5 R230 probes、`stability-lint --strict` 0 error / 0 warn、`stability-smoke` 8/8 gates）
- **雙端實機截圖實測（隔離無頭 Chrome CDP，暫存截圖已清）**：
  - 桌機 `1280×800`：`headerH = 44px`、`scrollH = 800px`（`shRatio = 1.00`）、無溢位、`-1` 提示與結果隱藏及按鈕停用實測通過、`1,250,000` 恢復通過。
  - 手機 `390×844`：`headerH = 44px`、`scrollH = 869px`（`shRatio = 1.03`）、`#mobileMiniResult` 置頂（y=126..191）、無截字與溢位。
  - 評審團 2.1 自評：**94 / 100（零 P0 / 零 P1，放行）**。
- **跨庫待辦提醒（本對話禁改共用庫）**：`webapp-kit/tools/regional-inventory.json` 中 `no-ask-skatt` 之 `engine` / `migrationStatus` 欄位待總控合批更新。

## 公開清單 18 語系一句話自然簡介草稿（R040）

- `en`: Calculate Norway ASK tax-free withdrawal headroom, skjermingsfradrag, and the 37.84% share and dividend tax (Norway).
- `zh-TW`: 試算挪威 ASK 帳戶免稅提領額度、Skjermingsfradrag 扣除與 37.84% 股利及股票利得稅（適用挪威）。
- `zh-CN`: 试算挪威 ASK 账户免税提取额度、Skjermingsfradrag 扣除与 37.84% 股息及股票收益税（适用挪威）。
- `ja`: ノルウェーの株式貯蓄口座（ASK）非課税引出枠、Skjermingsfradrag控除、37.84%株式・配当税を試算（ノルウェー向け）。
- `ko`: 노르웨이 ASK 계좌 비과세 인출 한도, Skjermingsfradrag 공제 및 37.84% 주식·배당세를 계산합니다(노르웨이 전용).
- `es`: Calcula el retiro libre de impuestos de tu cuenta ASK en Noruega, el skjermingsfradrag y el impuesto del 37,84 % sobre acciones y dividendos (Noruega).
- `pt`: Calcule a margem isenta de saque da conta ASK na Noruega, o skjermingsfradrag e o imposto de 37,84% sobre ações e dividendos (Noruega).
- `fr`: Calculez le plafond de retrait exonéré d'un compte ASK en Norvège, le skjermingsfradrag et l'impôt de 37,84 % sur les actions et dividendes (Norvège).
- `de`: Berechnen Sie das steuerfreie Entnahmelimit für das norwegische ASK-Konto, den Skjermingsfradrag und 37,84 % Aktien- und Dividendensteuer (Norwegen).
- `it`: Calcola la soglia di prelievo esentasse del conto ASK in Norvegia, lo skjermingsfradrag e la tassa del 37,84% su azioni e dividendi (Norvegia).
- `ru`: Рассчитайте необлагаемый лимит снятия со счёта ASK в Норвегии, вычет skjermingsfradrag и налог 37,84% на акции и дивиденды (Норвегия).
- `tr`: Norveç ASK hesabında vergisiz çekim sınırını, skjermingsfradrag indirimini ve %37,84 hisse/temettü vergisini hesaplayın (Norveç).
- `ar`: احسب حد السحب المعفى من الضرائب في حساب ASK النرويجي وخصم skjermingsfradrag وضريبة الأسهم والأرباح بنسبة 37.84% (النرويج).
- `hi`: नॉर्वे ASK खाते की कर-मुक्त निकासी सीमा, skjermingsfradrag कटौती और 37.84% शेयर व लाभांश कर की गणना करें (नॉर्वे)।
- `bn`: নরওয়ে ASK অ্যাকাউন্টের করমুক্ত উত্তোলন সীমা, skjermingsfradrag ছাড় এবং ৩৭.৮৪% শেয়ার ও লভ্যাংশ কর হিসাব করুন (নরওয়ে)।
- `id`: Hitung batas penarikan bebas pajak rekening ASK Norwegia, potongan skjermingsfradrag, serta pajak saham dan dividen 37,84% (Norwegia).
- `vi`: Tính hạn mức rút tiền miễn thuế tài khoản ASK Na Uy, khấu trừ skjermingsfradrag và thuế cổ phiếu, cổ tức 37,84% (Na Uy).
- `th`: คำนวณวงเงินถอนปลอดภาษีบัญชี ASK นอร์เวย์ ส่วนลดหย่อน skjermingsfradrag และภาษีหุ้นและเงินปันผล 37.84% (นอร์เวย์)

## 已知提醒與待辦

- 轉正式版（摘 `Beta`）前須將 `locales.js` 補齊全 18 語 UI，並依 `PERSONA-QA.md` 進行黑盒假人驗貨。
- 2026 年度正式 `skjermingsrente` 將由 Skatteetaten 於 2027 年 1 月公布（已設 `LAW_META.reviewDue = '2027-01-15'`，逾期會自動顯示低調黃條提醒）。

## GitHub 發布紀錄

- **儲存庫**：https://github.com/peterkuo/no-ask-skatt（Public，分支 `main`）
- **正式網址**：https://peterkuo.github.io/no-ask-skatt/
- **v001**：2026-12-27 首發上線
- **v002**：2027-01-01 `origin/main`（`9b13236` + `0f7fd78` 新增 `#helpShareApp`）
- **v003**：2027-01-01 A 軌 `calculator-kit` 同位取代＋整合 `NO-ASK-SKATT-P2-001`＋修復 `#helpShareApp` `window.prompt` 與列印 `[hidden]` 守衛
