# NO ASK & 37.84% Share Tax

A local, offline-ready calculator for Norway's **Aksjesparekonto (ASK)** and **37.84% share & dividend tax** (`1.72 oppjusteringsfaktor × 22%`), including **Skjermingsfradrag** deductions and ASK vs. standard account tax deferral comparisons.

- **Region:** Norway (`NO`, Skatteetaten 2025–2026 rules)
- **Languages:** Norwegian Bokmål (`nb`) and English (`en`) in Beta (`v001`)
- **Privacy:** 100% client-side in your browser; zero server uploads

## Key Features

- **ASK Withdrawal Planner:** Calculates tax-free return of cost basis (`innskutt kapital`) and unused `skjermingsfradrag`, plus exact `37.84%` tax on any taxable excess gain (`1.72 × 22%`).
- **Outside-ASK Share & Dividend Calculator:** Computes `37.84%` tax or loss deduction for dividends (`utbytte`) and direct share sales (`aksjesalg`) with `skjermingsfradrag`.
- **Skjermingsfradrag Estimator & Account Closure Option:** Optional collapsed estimator (2024: 3.9%, 2025: 3.6%) and full-account closure loss deduction (`opphør av ASK`).
- **Shareable Links, CSV Export & A4 Print Summary:** Share calculations via privacy-safe `#hash` URLs, download UTF-8 BOM CSVs, or print a clean A4 summary.

## Page Views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under `/no-ask-skatt/`. Local previews, offline launches, and downloaded HTML files skip counting.

## Development & Verification

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
