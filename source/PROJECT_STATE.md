# FARDAR — WEB — Iran Steel Market Intelligence
Updated: 2026-12-30
Status: TESTING — 1.4.0 local real-data preview ready for owner review
Path: C:\Projects\iran-steel-news
Local URL: http://127.0.0.1:8002/
Prior tested checkpoint: 92d6bc3 (1.3.0)

## Identity
This is the Google Apps Script / NEWS spreadsheet / Telegram / RSS portal.
It is distinct from C:\Projects\steel dashboard\iran-metal-exchange.
The original six Git commits and recovered source are preserved.

## Requested 1.4.0 scope delivered
- User-provided Google Sheet identified: Iran Steel News - Database, NEWS gid 861513485.
- Direct read-only connection, PUBLISHED rows only, original Persian and translations.
- Existing approved Telegram images/OCR remain available.
- Four news website feeds: Chilan, Fouladban, Iran Steel Association and Irasin.
- Fouladban bounded retry, durable last-success data and truthful stale/error status.
- Real supplier prices from three Ahan Melal product pages.
- Source row dates, delivery variants, exact displayed price, explicit currency/unit and tax basis.
- Price search, group/origin filters, 48-hour filter, pagination and CSV export.
- XLSX/CSV validation, preview and explicit atomic import. Invalid files preserve prior data.
- Persian/English/Chinese UI and mobile/desktop compatibility preserved.

## Evidence
Latest successful observed news result: 36 items, including 34 source headlines and 2 approved Sheet articles; all four RSS feeds succeeded.
Latest successful observed price result: 544 quotes: REBAR 358, HRC 106, GI 80.
473 quote dates were within 48 hours; 71 were older and labelled.
The Sheet contains NEWS, SOURCES, GLOSSARY, SETTINGS and LOGS, not a structured price sheet.
No cells, statuses, sharing, Google Script properties or triggers were edited.

## QA
Syntax checks and original RSS tests passed.
Market tests passed for Persian numbers, Jalali conversion, row dates, delivery variants, units, currencies, tax fields, validation and published-only projection.
Native XLSX extraction, preview, isolated atomic commit, invalid-file retention and formula rejection passed.
Forced 503 recovery test passed with real retained Fouladban snapshots and last-success timestamps.
Real browser tests passed at 1440/390 widths in fa/en/zh, including prices, news, CSV upload preview, filters, pagination, images and no horizontal overflow/runtime errors.
Source packages audited with zero reported vulnerabilities.
QA_RESULT.json and QA_PRICES_RESULT.json hold source status and test evidence.
No synthetic test rows were written to product data.

## Next stage
Owner reviews this running local sample.
If additional structured price data is supplied, map its columns explicitly; do not infer units or currency.
Later: server selection, authenticated remote administration, deployment, domain/TLS and independence testing.
No hosting purchase or public deployment has been performed.
Central Master Control was not edited; this file is its ready-to-register status.
