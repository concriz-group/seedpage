# Quickstart: checking Cloudflare Pages publishing

## Offline (tests)

```bash
npm run test:coverage
```

Proves, against `fixtures/cloudflare-fake.js` and the fake GitHub:

- a Drive site published to Cloudflare only: token asked, project made, every file sent, address kept;
- published again after one page changed: only that page's files (and the search index) sent;
- a site on GitHub Pages switched to Cloudflare: built at the root with the `pages.dev` address, published
  only there, host and address recorded, the old GitHub address reported as left online;
- a switch whose Cloudflare publish fails (fake answers 500): the site stays on GitHub, `domain` written back;
- a token without Pages permission: refused and not kept; a revoked token: asked again, host kept;
- limits: 20,001 files or a 26 MiB file stops the publish before any upload.

## In SeedPage (`npm start`, isolated home)

```bash
SEEDPAGE_HOME=<scratch>/sp-home SEEDPAGE_CLOUDFLARE_API=http://127.0.0.1:<fake port> node src/start.js --no-open
```

`SEEDPAGE_CLOUDFLARE_API` points SeedPage at a running fake (`node fixtures/cloudflare-fake.js --serve`)
so the wizard and the publish panel are checked end to end without a Cloudflare account:

1. List of sites -> a Drive or GitHub site -> publish panel: both hosts offered, one to pick, each with its sentence.
2. Choose Cloudflare Pages: the token steps and the paste field show; paste `test-token`.
3. Publish: steps show; the panel and the list show the `pages.dev` address marked Cloudflare.
4. Switch to GitHub Pages (fake GitHub): the address changes, the Cloudflare one reported as left online.
5. Forget the token: the next Cloudflare publish asks again.

## Real Cloudflare (owner's go-ahead needed)

With a real token on a test account: publish a starter site, compare one file's hash with
`wrangler pages deploy --dry-run` output if in doubt (R2), open the address, and check the
response headers (`curl -I`) carry the CSP from `_headers`.
