# AKA XII — Iran Steel Market
Version 1.4.0 · tested local real-data preview · 2026-12-30

## Run on Raha-Laptop
Open the desktop shortcut "FARDAR Steel News Preview", or run Launch.cmd.
URL: http://127.0.0.1:8002/
The HTTP server is bound to the local computer. This revision was not published to a new public host.

## Runtime and installation
- Node.js 22 or later.
- Run npm ci --ignore-scripts on a fresh checkout.
- Runtime dependencies: parse5 and jalaali-js, pinned in package-lock.json.
- Native XLSX upload reading requires Python with openpyxl. Raha-Laptop already has both. PYTHON_EXECUTABLE may select a Python installation. CSV and web prices work without Python.
- PORT changes the preview port; Launch.cmd targets the default 8002.
- Browser tests reuse the existing Playwright installation and Edge. PLAYWRIGHT_MODULE and BROWSER_PATH can select other installations.

## Live connections
### News spreadsheet
The user-provided "Iran Steel News - Database" spreadsheet, NEWS tab gid 861513485, is read directly through its existing public read access.
Only rows with Status=PUBLISHED enter the public news API. Original Persian, English/Chinese translations, approved OCR and existing image delivery are preserved.
No spreadsheet cells, publication statuses, sharing, Apps Script properties or triggers were changed.
At inspection, NEWS had 87 records: 2 PUBLISHED, 82 PENDING_REVIEW and 3 TEST. It has no dedicated price table.
The original published-news Apps Script endpoint remains a fallback and supplies approved Telegram images.
SOURCES, GLOSSARY, SETTINGS and LOGS contents are not exposed by the site.

### News websites
Chilan, Fouladban, the Iran Steel Association, and Irasin.
Only source headlines, source publication dates and links are used; Irasin headlines are filtered for steel/mining relevance.
Fouladban returned intermittent HTTP 503. The reader now retries transient errors once within a bounded timeout, respects long Retry-After, and keeps a durable last-success snapshot.
Cached articles retain original publication times and are marked when refresh fails. A source-server outage is not represented as a fresh successful collection.
Final successful news QA observed 34 source headlines plus 2 published spreadsheet articles.

### Prices
Ahan Melal's public rebar, hot-rolled sheet and galvanized-sheet price pages.
These are supplier quotes. The exact displayed ex-tax price is preserved; the source's tax-inclusive price is separately retained.
Currency and sales unit are explicit. No rial/toman or kilogram/tonne conversion is performed.
Each row's own date and delivery point are extracted. The table date is used only as a labelled fallback.
Older quotes remain visible with an old-data label, and can be filtered out.
Observed QA: 544 quotes — 358 REBAR, 106 HRC, 80 GI; 473 dated within 48 hours and 71 older.
Counts and availability can change with source updates.

## XLSX / CSV price inputs
Open the spreadsheet panel below the price table, choose a file, preview validation, then explicitly apply it.
The source spreadsheet above is the NEWS database. Local price-file inputs are a separate supported connection.
Required columns: product, price, currency, unit, asOf.
Persian aliases: محصول، قیمت، واحد پول، واحد، تاریخ.
Optional: manufacturer, specification, source, sourceURL, tax, category.
Currency: IRT or IRR. Unit: kg, ton or piece. Dates: ISO Gregorian or Jalali.
The Prices sheet is preferred in XLSX; otherwise the first worksheet is read. Headers must be on row 1.
Formulas, macros, encrypted files and oversized inputs are rejected. No macros or formulas run.
Invalid imports do not overwrite the last valid file. Preview does not persist any input.
A successfully applied price file replaces only the previous imported price dataset. Source website snapshots are preserved.
CSV export supports the same schema and active filters, with UTF-8 BOM and formula-injection escaping.

## Storage
data/cache stores durable source snapshots; data/imported-prices.json stores validated price-file records.
These runtime files are ignored by Git and never served as static files.
The public API exposes only the documented fields, not full workbooks or private spreadsheet tabs.
POST import is restricted to same-origin local requests. No remote upload service was deployed.

## Checks
npm run check
npm test
npm run test:browser
QA_RESULT.json records the news/browser checks.
QA_PRICES_RESULT.json records real price/source and spreadsheet-preview browser checks.
Tests use isolated temporary files; no synthetic QA price/news rows are inserted into the product dataset.

## Future server deployment
Use the Node server behind a configured reverse proxy, with deliberate host/origin validation and upload authentication before enabling remote writes.
Install Node dependencies and the Python XLSX reader dependency; migrate the runtime data directory as well as source.
Cloud deployment, domain, TLS and unattended server scheduling remain a later stage.

## Source history
The original source was recovered from the intact Git objects in Downloads/iran-steel-news-v09.
Six original commits were retained; checkpoint 92d6bc3 preserves the tested 1.3.0 preview.
The historical README.txt describes an early version; this README is current.
