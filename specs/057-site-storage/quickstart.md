# Quickstart: validating where a site lives

## Tests

```bash
npm run test:coverage
```

Covers: `placeOf` over old and new registry entries; local creation with no network
adapters; GitHub private and public creation against a fake GitHub (scopes asked, repositories
private or public, nothing written to the wrong one, retry reusing repositories); move to
GitHub keeping every commit; move to Drive for every starter (fake Drive, built pages equal
apart from Drive addresses) and for one edited site with tags, policies, resources and a nested
asset; publish of a local site answering `move_first`.

## In SeedPage (`npm start`)

1. Without Google or GitHub connected: create a site "Only on this computer" from the product
   starter. It opens for editing in under a minute; the list says "This computer".
2. Edit two pages. In the list choose "Move to GitHub", "Private sources": two repositories
   appear in the account, the sources one private with the edits in its history, the pages one
   public and empty.
3. Put it online: the public repository has only the built pages; the site answers at its
   address; the sources repository is still private.
4. Create another local site and "Move to Google Drive": the Drive folder has Docs and Sheets;
   the site opens from Drive; the local copy is in the site trash.
5. An existing GitHub site (made before) still opens and shows "GitHub, everything public".

Steps 2 to 4 create real repositories and Drive files: done by the owner, or with their
explicit go-ahead.
