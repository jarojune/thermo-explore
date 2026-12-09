# ADR 0002: Host on Cloudflare Pages, deployed from CI

- **Status:** accepted
- **Date:** 2026-12-09

## Context

D12 in [`docs/decisions.md`](../decisions.md) left hosting to the project owner. Static hosts
with header control and per-branch previews were recommended. The owner chose
**Cloudflare Pages**.

## Decision

- **Host:** Cloudflare Pages, project `thermo-explore`, with `main` as the production branch.
- **Deploys come from GitHub Actions** (`wrangler pages deploy`), not from Cloudflare's Git
  integration. The `deploy` job runs only after lint, typecheck, unit/property/statistical
  tests, the content check, the build and the Playwright/axe suite have all passed. It
  uploads that same `dist/`, test report included.
- **Every branch gets a preview URL;** `main` is production.
- **Headers** live in `apps/site/public/_headers`.

## Consequences

- The site can only be published from a build that passed every check. The Verified panels
  always show the report of the build that is live.
- Two repository secrets are required (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
  Without them the deploy job skips itself, so forks and new clones still pass CI. Setup steps
  are in [`docs/deploy.md`](../deploy.md).
- Wrangler is pinned in the workflow, so a deploy cannot change behaviour on its own.
- Cross-origin isolation headers can be added in `_headers` if a future engine needs
  `SharedArrayBuffer`.
