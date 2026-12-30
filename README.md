# FARDAR — Iran Steel Market — Cloud Preview 1.4.2

Public sample: https://fardar-iran-steel-preview.f16-team-2277.chatgpt.site/

This branch contains the source of the deployed cloud sample. The existing `main` branch and the earlier laptop project are preserved.

## Source and local paths

- GitHub branch: `cloud-preview`
- Cloud source on Raha-Laptop: `C:\Projects\iran-steel-news-online`
- Earlier standalone project: `C:\Projects\iran-steel-news`
- Tested deployed application source: `82964cf721519db528796f9bcf48704dcca438b1`
- `source/`: original frontend, Google Apps Script, local server, feeds and import modules.
- `cloud/`: Worker routing, owner authorization, D1 filesystem adapter and native XLSX import.
- `drizzle/`: D1 schema migration.
- `.openai/hosting.json`: existing Site identity and Worker/D1 configuration.

## Install and build

From this repository root, run `npm ci`, `node tests/test-owner-access.mjs`, then `npm run build`. The deployable output is `dist/`. Keep the committed package lock.

For the original laptop development server, use the earlier project and its README/Launch.cmd. The cloud Worker uses Cloudflare runtime bindings and is not a plain Node HTTP server.

## Hosted configuration

The existing Site has a D1 binding named `DB`. `PREVIEW_OWNER_EMAIL` is configured as a secret runtime value, outside Git. Set it to the verified owner identity when moving to another host; missing configuration disables imports. Preserve the platform identity integration for protected writes. A new host needs its own owner authentication integration and D1-compatible storage.

Viewing is public. File import requires a signed-in owner and same-origin POST. Never commit owner secrets, tokens, `.env`, input spreadsheets or runtime caches.

## Verification — 2026-12-30

The anonymous public homepage and data APIs returned HTTP 200 without cookies or authorization. Observed: 2 approved Sheet stories, 33 source headlines and 452 prices. Anonymous import returned 401. Worker health reported 1.4.2, D1 available and no laptop dependency. Counts change as sources update. Hosted interactive owner upload was not retested for the sharing change.

A full Git-history bundle is retained under the earlier project's `backups/` directory on the laptop. Dependency folders and generated builds can be recreated and are excluded from Git. Runtime D1 contents are separate from source control.
