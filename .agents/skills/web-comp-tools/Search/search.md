# Search

The search of a prerendered static site comes from one of two engines. This page decides which. **These are general rules, valid for any static site. How an engine is wired in depends on the tech stack, so read the stack's skill as well: for a Fumadocs site, the `fuma` skill.** The server side of Meilisearch is on [its own page](meilisearch.md).

**Use Meilisearch, unless the user explicitly asks for Pagefind or the host has no Meilisearch server** (decided 2026-11-04). On the host, `curl -s http://127.0.0.1:7700/health` answers `{"status":"available"}` when the server runs. Do not set up Pagefind just because it is simpler.

| | Meilisearch | Pagefind |
|---|---|---|
| Server | one per host, already running; the site needs a public search route and a key | none |
| Index | filled by a pipeline step after every release | built inside the site build |
| Misspelled words | found (a typo is tolerated in words of 5 or more letters) | not found, exact words only |
| When it is down | search is down, the dialog says so | nothing to go down |

## Pagefind

An index of static files that the site's own build writes next to its pages: no server, nothing to operate. It has no page here, because what the index must hold and how the dialog loads it depend on the framework. Read the stack skill.

## Navigation

- [Meilisearch](meilisearch.md): the server side, whoever the site is: how the read and write paths fit together, the two keys, why the index is rebuilt in full on every release, how typos behave, and the checks of the public route. Read it when a site gets Meilisearch search, when the server or a key must be set up, or when a search answers wrongly.
