# Environments and content promotion (export / import)

Status: proposal. Open decisions are marked **Decision**.

## Two different things called "environment"

Mixing them up is the classic CMS mistake, so they are kept apart:

1. **Content stages, inside one environment:** draft → preview → live. This is the daily
   flow for editors and is handled by releases (`governance.md`): edit in Drive, preview,
   publish. Editors never copy content between environments to publish a page.
2. **Environments** (`dev`, `test`, `qa`, `pre`, `prod`): isolated copies of the whole
   stack, used to validate **processor changes** (new blocks, new templates, a new
   layout, an upgrade) and **large content restructures** before they reach production.

Each environment is fully isolated:

| Per environment | Example (`qa`) |
|---|---|
| Drive root folder (or Shared Drive) | `Agrocatanho [qa]` |
| Identities (builder, operations) | `cms-builder-qa@…` |
| Output target and URL | `qa.agrocatanho.example` |
| Config overrides | base URL, analytics off, `noindex` |
| Secrets | GitHub environment `qa` |
| Processor version | the branch or tag deployed to that environment |

The environment list is configuration (any names, any number); `prod` is the only one
with special rules: protected deploy, its own identities, indexable.

## Configuration

```
environments/
  dev.json  qa.json  pre.json  prod.json   # rootFolderId, baseUrl, target, flags
```

- No secrets in these files, only identifiers and flags; secrets come from the
  environment's secret store (`security.md`).
- `site.config` in Drive may hold per-environment overrides (an `environment` column), so
  content-level settings such as the analytics ID differ without code changes.
- Every non-prod environment forces `noindex`, a closed `robots.txt` and, where the host
  supports it, access protection (Cloudflare Access, basic auth).

## Export / import

### What moves

A **package**: a selection (whole site, a folder, a page) plus everything it depends on:
templates, layouts, fragments, assets and `site.config`, computed from the dependency
graph the build already keeps.

### Two transports

- **Drive to Drive copy** (between environments in the same Google account or
  organization): `files.copy` of each file into the target tree, same relative paths.
- **Portable package** (backup, moving across accounts, keeping content in git): a zip with
  a `manifest.json` (paths, types, source IDs, checksums) and each file exported (Docs as
  `.docx` or the Docs JSON, Sheets as `.xlsx`/CSV, assets as is). Import recreates the
  files in Drive.

### The hard part: references

Pages reference templates and fragments by **Drive link**, i.e. by file ID, and IDs
change when a file is copied. Import therefore runs in two passes:

1. create or update every file and build a map `sourceId → targetId`;
2. rewrite every Drive link inside the imported Docs and Sheets using that map
   (Docs API `batchUpdate`), so the target environment never points back to the source.

Links to files outside the package are reported, not silently kept. This includes a
shared grid Sheet referenced by `extends` in `site.config`
(`docs/design/layouts.md`): either it travels with the package and the link is remapped,
or the target environment must already have its own copy.

### Idempotency and conflicts

- Every imported file carries `appProperties.cmsSourceId` (and the source environment), so
  importing again **updates** the matching file instead of creating a duplicate.
- Import is **dry-run by default**: it prints a plan (create / update / unchanged / conflict
  / broken reference) and changes nothing until confirmed.
- Conflict policy per run: `skip`, `overwrite`, or `fail` when the target was edited after
  the last import (compared by modified time).
- Deletions are never propagated implicitly; they are an explicit option, listed in the
  plan.

### Safety

- Export uses the builder's read-only identity on the source; import uses the
  operations identity of the **target** environment. Importing into `prod` requires
  `prod` approval (GitHub environment protection now, the governance workflow later).
- Every export and import is an audit event with the manifest attached.
- See `security.md` for the open question about service accounts creating files in a
  personal Drive.

## Suggested phases

1. Environment config files and per-environment builds (`--env qa`), non-prod hardening.
2. Export to portable package (read-only, low risk, also gives backups).
3. Import with dry-run, ID mapping, link rewriting and `cmsSourceId` idempotency.
4. Drive-to-Drive promotion as export + import in one command; later a button in SeedPage
   screens.

**Decision:** how many environments for the first site. Recommendation: start with
`dev` and `prod` only; the design supports adding `qa`/`pre` as configuration, without
code changes.
