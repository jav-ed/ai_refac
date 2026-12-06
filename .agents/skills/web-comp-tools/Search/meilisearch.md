# Meilisearch

Typo-tolerant search for a prerendered static site, from a Meilisearch server that the site's host already runs, one for every site on it. The price for a site is a public search route on the same host and a sync step after every release, and **there is no fallback**: when the server is down, search is down, and the dialog says so. Built and run on a real docs site on 2026-10-18 and 2026-10-19 (Meilisearch v1.55.0). Which engine to choose is on the [Search](search.md) page. **This page holds the general rules, valid for any static site. The dialog, the sync script and the pipeline step depend on the tech stack: read the stack's skill as well (for a Fumadocs site, the `fuma` skill).**

## How it fits together

The site is static files, so a search needs a copy of their text. Meilisearch holds that copy as an index, and two separate paths touch it:

| Path | Who | Route | Can do |
|---|---|---|---|
| **Read**: a visitor searches | The browser | `https://<site>/search-api/...` → Caddy → Meilisearch on `127.0.0.1:7700` | Exactly one call, `POST /search-api/indexes/<index>/search`. Caddy answers 404 to everything else, so the public route can neither write nor list |
| **Write**: the index gets the new pages | The pipeline, after the deploy | SSH tunnel to the loopback port of the host. **Not through Caddy** | What the deploy key allows on indexes named `<site>-*` |

Caddy is only the door for visitors' searches. The fresh content gets in through the pipeline step, and that step is the point: **every release must refresh the index**, or search keeps answering from an older build. A failure of the step leaves the site live and the previous index in place, and fails the run. The Caddy snippet of the route comes with the stack's Caddy snippets (the `fuma` skill has one).

## What the server needs (whoever runs it)

- Production mode (`MEILI_ENV=production`: development mode answers without a key), bound to `127.0.0.1:7700` only, master key of at least 16 bytes through an environment file, never on the command line. A systemd unit with `PrivateTmp=true` next to `ProtectSystem=strict` (uploads go to the temp folder first).
- Two keys, each created with a **fixed `uid`** so a rebuilt data folder gives the same key values:
  - **Search key** (public, goes into the site's build): `actions: ["search"]`, `indexes: ["<index>"]`.
  - **Deploy key** (secret, in the secret store the pipeline step reads): `actions: ["documents.add","documents.get","indexes.create","indexes.get","indexes.delete","indexes.update","indexes.swap","settings.update","tasks.get"]`, `indexes: ["<site>-*"]`. A prefix-limited key cannot read the swap task (it names two indexes), so a sync confirms the swap by reading a document of its own run from the live index.
- The Caddy route above. Server install, unit and key creation are the host operator's job; a site only needs the two keys and the route.

## Why a full rebuild, no cache

Every release rebuilds the whole index into `<index>-next` and swaps it in; nothing is cached and no old version is kept. On a docs site of about 1300 documents the step took 1 s of a 14 s pipeline. Document ids are the page slug plus a running counter, so one new paragraph shifts every later id on its page, and an incremental update would have to track and delete removed text by hand; a full rebuild leaves no stale text and repairs a lost index by itself. The swap is not versioning: the new index replaces the live one in one step, so a failed upload leaves the live index untouched and search is never empty. The temporary `-next` index is deleted right after, so exactly one index remains. Measured on a docs site of 23 pages: 1305 documents (119 KB of text) and a 2.2 MB data folder on the server; across repeated syncs the index folder stayed flat and only the task log grew, by about 20 KB per sync. Only extracted text snippets are sent, never the Markdown or HTML files.

## Typos

Defaults apply: ranking by words, typos, proximity, attribute and exactness; the last word of a query matches as a prefix; **a word of 5 or more letters tolerates one typo, 9 or more two. Shorter words take none**: "kotln" finds Kotlin, "mvoe" and "refc" find nothing. The lever is `typoTolerance.minWordSizeForTypos`; it also lets more near-misses through, so measure first.

## Check the public route

Against the real site, with the search key (`$KEY`):

| Request | Expected |
|---|---|
| `POST /search-api/indexes/<index>/search` with `Authorization: Bearer $KEY` and `{"q":"kotln"}` | 200 with hits |
| the same without the header | 401 |
| the same for another index, `GET /search-api/health`, `GET /search-api/indexes`, a GET on the search path | 404 `Not found` |
| the search call while the service is stopped | 502 `Search backend unavailable` |
