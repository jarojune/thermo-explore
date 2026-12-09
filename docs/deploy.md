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

## Custom domain (optional)

Add it in the Pages project under _Custom domains_. Cloudflare provisions the certificate. The
site uses relative, base-aware links (`href()` in `apps/site/src/lib.ts`), so nothing in the
build changes.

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
