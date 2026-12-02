# Research: Own domain on GitHub Pages

- **Decision**: the `domain` setting is the source of the own domain. **Rationale**: it is
  already the site's address in the settings and in every build; a second field would
  disagree with it. **Alternative**: a field in the publish panel (rejected: two truths).
- **Decision**: both a `CNAME` file and the Pages API `cname`. **Rationale**: a branch
  published from `docs/` is replaced on each publish; the file keeps the domain across
  publishes, the API call applies it at once and reports a refusal. **Alternative**: API
  only (the next publish's tree would drop GitHub's own CNAME commit).
- **Decision**: HTTPS enforcement is asked on every publish and its refusal ignored.
  **Rationale**: GitHub refuses it until its certificate is issued, minutes to hours after
  DNS points at it.
- **Decision**: GitHub Pages addresses `185.199.108.153` to `185.199.111.153` for an apex,
  `CNAME` to `owner.github.io` for a subdomain and for `www`. **Source**: GitHub Pages
  documentation, "Managing a custom domain".
- **Decision**: Cloudflare Pages keeps today's behaviour. **Rationale**: owner chose GitHub
  Pages for launch (2026-12-02); Cloudflare's custom domains are a separate API.
