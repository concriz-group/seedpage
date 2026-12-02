# In-context editing on the preview

Status: proposal (2026-10-13), to be built in small steps. Nothing is implemented yet.
It replaces the three steps sketched in `docs/design/components.md` §6.2.

## 1. The idea

Editors work on the page as visitors will see it, as in Adobe AEM's page editor and
Universal Editor:

- **Edit and view modes.** In edit mode, hovering shows each component's outline and
  name. Clicking selects it, and a dialog shows its fields. Text can be typed in place.
- **Structure.** Drag and drop moves components inside a region and between regions. The
  palette inserts new ones. Components can be deleted.
- **Reusable content is protected.** Blocks that come from a fragment or a template show
  as locked on the page. "Edit fragment" opens the fragment alone, in its own page.
- **Templates and layouts** get their own editor later, with device widths, and region
  sizes changed by dragging.

Every change is written to Drive underneath: Docs for pages and fragments, Sheets for
configuration, layouts and collections, files in `content/assets` for uploads. **Drive
stays the only store**, a kind of content repository (the role JCR plays in AEM). SeedPage
keeps no copy of the content (constitution VIII; a page model stored by SeedPage stays
rejected).

## 2. Product tiers

- **Basic (what exists):** editing in Docs and Sheets, the Components palette with Copy,
  preview and publish from the toolbar. Enough for simple sites, and it keeps working in
  every tier.
- **Premium (SaaS):** in-context editing, so editors rarely open Drive. Drive editing still
  works in parallel; both surfaces change the same files.

The business model is still open (`docs/design/distribution.md`). This design only
assumes that in-context editing can be a separate, optional module.

## 3. Architecture

```
preview page (edit mode)          service                         Google
  overlay script  ── change ──▶  edit API  ── Docs/Sheets API ──▶  Doc / Sheet
       ▲                           │ (editor's own token,
       │                           │  revision check)
       └──── updated block ◀── render the changed block at once
                                   │
                         Drive watcher → page rebuild → preview (as today)
```

- **Source map.** Preview builds (never live builds) mark each rendered block with where
  it came from: `data-seedpage-file` (Doc ID), `data-seedpage-block` (its table's position in that
  Doc), `data-seedpage-region`, and `data-seedpage-origin` = `page` | `fragment` | `template` |
  `collection`. The overlay reads these attributes; it never guesses from the markup.
- **Overlay.** A script that the service adds to preview pages only, and only in edit mode.
  Published pages never get it.
- **Dialogs come from the component schema.** The fields, kinds and variants of feature
  009 (`editor` in each component) and of template components (016) already describe
  every component. The dialog is generated from them, so a new component gets a dialog
  without code.
- **Edit API.** The service turns an edit ("set field `title` of block 3 to …", "move
  block 3 before block 1", "insert `teaser` after block 2") into Docs API requests. It
  reads the Doc first and sends the requests with `writeControl.requiredRevisionId`, so a
  change made meanwhile in Docs is never overwritten. A conflict reloads the block.
- **Fast feedback.** The service renders the changed block with the same pure renderer
  and returns it at once. The full page follows through the watcher and the single-page
  rebuild of feature 012.
- **Identity.** Writes use the editor's own Google sign-in, so Drive history shows who
  changed what and Drive sharing still decides what each person can edit. The builder
  service account stays read-only.

## 4. What Google's APIs allow (to verify in spikes)

- **Text and fields:** cell text can be replaced (delete a range, insert text). Bold,
  italic and links need text style requests. Simple, and enough for most fields.
- **Moving a component:** the Docs API cannot move a table. A move is a delete plus an
  insert of a rebuilt table. The table's own formatting and any comments anchored inside
  it are lost. Our block tables are simple, so this is acceptable. It must be stated in
  the UI.
- **Images:** `insertInlineImage` needs an address Google can fetch. Uploads go to
  `content/assets` first. Then the cell either refers to the asset by name, which
  collections already support and blocks would need, or the image is inserted from a
  temporary public URL.
- **Scopes:**
  - editing existing Docs needs `documents`, a sensitive scope that requires Google's
    app verification;
  - creating files can use `drive.file`;
  - moving or renaming files the app did not create needs `drive`, a restricted scope
    that requires a yearly security assessment.

  This weighs on the SaaS decision (`docs/design/distribution.md` §2).
- **Collections:** a row of a Sheet is edited through the Sheets API. Its dialog comes
  from the column names.

## 5. Steps

Each step is usable on its own.

1. **Source map and edit mode, read-only.** The toolbar gets an Edit/View switch. Edit
   mode outlines components with their names, marks fragments and templates as locked,
   and "open in Docs" jumps to the right Doc.
2. **Edit fields.** Select a component, edit its fields in a dialog, type short texts in
   place. The change is written to the Doc and the block is redrawn.
3. **Structure.** Insert from the palette, delete, and drag and drop inside and between
   regions.
4. **Fragments and collections.** "Edit fragment" opens the fragment's own preview in
   edit mode. Collection items are edited in a dialog (Sheet rows).
5. **Assets and pages.** Upload images to `content/assets`, create and rename pages.
6. **Templates and layouts.** Template and layout editing, with device widths, region
   sizes changed by dragging (the `width-<bp>` columns of the layout Sheet), and allowed
   components per region.
7. **Working together.** Who else is editing, clear conflict messages, and undo through
   Drive's revision history.

## 6. Open decisions

- **Decision:** whether edit mode lives in the extension, in the preview page itself
  after "Sign in to SeedPage", or in a CMS web app that frames the preview, as the
  Universal Editor does. Recommendation: in the preview page. It already has its own
  host and sign-in (feature 011), and it needs no extension, which matters for a SaaS.
- **Decision:** how rich-text editing in place maps back to Docs styles (headings,
  lists, links). Start with plain text and links. Edit rich text in the dialog.
- **Decision:** locking while someone edits the same Doc in Google Docs. Recommendation:
  no locks. Rely on revision checks, and show "changed in Docs, reloaded".
