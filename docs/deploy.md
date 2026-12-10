# Deployment

The site is a static build hosted on **Cloudflare Pages** ([ADR 0002](adr/0002-cloudflare-pages.md)).
CI deploys it: the `deploy` job in `.github/workflows/ci.yml` runs after every check has
passed, and uploads the exact build that was tested, including the test report behind the
Verified panels.

| Push to          | Goes to                                                |
| ---------------- | ------------------------------------------------------ |
| `main`           | production: `https://thermo-explore.pages.dev`         |
| any other branch | a preview: `https://<branch>.thermo-explore.pages.dev` |

Slashes and other unusual characters in branch names become `-` in preview URLs. Each
deployment also gets a permanent URL of its own, and the job's summary and the GitHub
"Deployments" panel link to it. If the `thermo-explore.pages.dev` subdomain is already taken,
Cloudflare adds a suffix. The job reads the real URL from Wrangler's output.

## One-time setup

The deploy job skips itself, with a notice, until these two repository secrets exist.

1. **Create an API token** in the Cloudflare dashboard: _My Profile → API Tokens → Create
   Token → Create Custom Token_, with the single permission **Account → Cloudflare Pages →
   Edit**, limited to your account.
2. **Find your account ID** on the dashboard's _Workers & Pages_ overview, in the right-hand
   sidebar.
3. **Add both as GitHub Actions secrets** under _Settings → Secrets and variables → Actions →
   New repository secret_:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. **Push any branch.** The first deploy creates the `thermo-explore` Pages project, with
   `main` as its production branch.

Don't also connect the repository through Cloudflare's own Git integration. That would build
the site a second time, without the tests or the test report. Projects created by direct
upload, as this one is, cannot be switched to Git integration anyway.

## Site address

`site` in `apps/site/astro.config.mjs` is the production address,
`https://thermo-explore.pages.dev`. Canonical links, Open Graph tags, `sitemap.xml` and
`robots.txt` are built from it. Preview builds use the same address on purpose: their
canonical links point at production, and Cloudflare sends `X-Robots-Tag: noindex` on
preview deployments, so previews stay out of search results.

## Custom domain (optional)

1. Add it in the Pages project under _Custom domains_. Cloudflare provisions the certificate.
2. Change `site` in `apps/site/astro.config.mjs` to the new address (or set `SITE_URL` in the
   build environment), so canonical links and the sitemap use it.

Internal links are relative and base-aware (`href()` in `apps/site/src/lib.ts`), so nothing
else changes.

## Not-found page, icons and social card

- `apps/site/src/pages/404.astro` builds `404.html`, which Pages serves, with status 404, for
  any path it has no file for. It is marked `noindex` and left out of the sitemap.
- The favicons (`favicon.svg`, `favicon-32.png`, `favicon.ico`, `apple-touch-icon.png`) and
  the 1200 × 630 social card `og.png` live in `apps/site/public/`. They are rendered by
  `apps/site/scripts/brand.ts`: edit the SVG or HTML there, then run
  `node scripts/brand.ts` from `apps/site` and commit the results.

## Headers

`apps/site/public/_headers` sets the response headers:

- hashed assets under `/_astro/` are cached for a year;
- a few conservative security headers apply to every page.

If a future engine needs `SharedArrayBuffer`, enable cross-origin isolation here
(`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`).
Architecture decision D11 avoids needing it for now.

## Deploying by hand

```sh
pnpm test && pnpm report:tests && pnpm build
npx wrangler@4 pages deploy apps/site/dist --project-name=thermo-explore --branch=my-branch
```

Run `npx wrangler login` first, or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
