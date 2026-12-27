# no-ask-skatt 接手紀錄

## 專案定位與分類

- **類別與地區**：**(A) 類硬法規地區限定 App**，`data-region="NO"`（Norway／挪威）
- **顯示名稱**：`NO ASK & 37.84% Share Tax`（挪威 ASK 帳戶與 37.84% 股利稅）
- **目前版號**：`v001 · Beta`（`version.js` 為 `v001`，頁首純文字 `v001 · Beta by TaiOne`）
- **核心法規依據**：`calc.js` 導出 `LAW_META = { region: 'NO', taxYear: '2025-2026', effectiveFrom: '2025-01-01', reviewDue: '2027-01-15', authority: 'Skatteetaten', officialUrl: 'https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/aksjer-og-verdipapirer/aksjesparekonto/' }`（22% alminnelig inntekt × 1.72 oppjusteringsfaktor = 37.84%，扣除 Skjermingsfradrag）。
- **發布狀態**：已完成本地實作、硬防線驗證、評審團 2.1 雙端審查與乾淨本機 commit；**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 directory-queue**。

## 驗收與評審團 2.1 紀錄

- **評審團 2.1 最終分數**：**94 / 100（零 P0 / 零 P1，放行）**
  - 第一輪（82 分）：揪出 P0（`en` 千分位逗號輸入導致 `parseNokToOre` 誤判小數點）與 P1（`390×844` 首屏底端 `#mobileMiniResult` 裁半＋標題與分頁截字），已全面修繕並通過第二輪複驗。
- **硬防線結果**（2026-12-27）：
  - `node tools/prepare-preview.mjs`：`Preview v001`
  - `node --test tools/verify.mjs`：19/19 Pass（含 `LAW_META`、跨年度 `reviewDue`、整數 øre 守恆、千分位解析、CSV BOM 與公式跳脫、18 語 `directory-names.json`、離線單檔與 SW 一致性）
  - `node ../webapp-kit/tools/stability-lint.mjs . --strict`：0 error / 0 warning
  - `node ../webapp-kit/tools/stability-smoke.mjs no-ask-skatt`：8/8 gates Pass
- **雙端實機截圖實測**（無頭 Edge 隔離上下文，結束後已清除暫存）：
  - 桌機 `1280×800`：`headerH = 44px`、`shRatio = 1.00`、雙欄一屏完整呈現、無水平溢位。
  - 手機 `390×844`：`headerH = 44px`（`#language` 收進「？」頂端）、Tab 1 `shRatio = 1.03`、`#mobileMiniResult` 置頂即見、無截字與溢位。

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

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T16:07:04.629Z
- **GitHub 儲存庫**：https://github.com/peterkuo/no-ask-skatt（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/no-ask-skatt/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs no-ask-skatt --sync --queue` 投遞至 `webApps` 待合批收錄。
