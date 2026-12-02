# Feature 069: components for documentation sites

The seedpage.uk Docs section (and any customer's documentation) is written with SeedPage
itself. Four pieces were missing; the rest (breadcrumb, toc, search, tabs, accordion,
table) existed.

## User stories

1. **Code** (P1). An author shows a command or a piece of code exactly as written, with
   its language named; a reader copies it with one button.
   - One line per paragraph; spaces, `<`, `&` kept; marks (bold, headings) read as text.
   - Copy button only where the browser has a clipboard; it says "Copied" for 2 s.
   - The `<pre>` is focusable (scrollable region) and the page indentation never adds
     spaces inside it.
   - In the editor the field is a monospace multi-line box (field kind `code`).
2. **Note** (P1). An aside the reader should not miss: title optional, text, variants
   `tip` and `warning`; `role="note"`.
3. **Side menu** (P1). `nav` variant `side`: a section's menu (root = the section),
   vertical, no collapse toggle, its own label ("Section navigation").
4. **Previous and next** (P2). `pager`: the pages before and after the current one in the
   order of a menu with `nav`'s settings (root, order, items), every level open; nothing
   when the page is not in that menu.

## Requirements

- Every text in en, pt-BR and es; namespaced classes; Lighthouse 100 stays.
- Works the same for Drive, folder and Git sites (the build reads cells only).

## Out of scope

- Syntax colouring (would need a script or a build-time highlighter; later if asked).
- A weight/order field for pages (manual `order` with `items` covers ordering).
