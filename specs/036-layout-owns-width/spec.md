# Feature 036: the layout decides a component's width

Status: approved by the owner 2026-11-23 ("pode"), after a review of the restaurant
starter in the editor.

## Why

The editor's Layout mode sets a span and an offset per breakpoint for each component,
and the core model (core-model.md §6) says width and centering are the editor's, never a
hidden rule. The starter themes broke that: about 25 rules narrow a component inside its
columns (a gallery of pairs, the menu, opening hours, quotes, the lead) or stretch it past
them to the screen's edges (the restaurant's hero, coloured bands), and turning a style on
or off changed the space a component takes. Someone editing sees 12/12 and gets a narrow
centred box, and cannot size it in Layout.

## What

1. **A style arranges what is inside the box; it never changes the box.** Theme CSS on a
   component's own element may not set its width, max width, side margins or negative
   margins. A test reads every theme and fails on such a rule.
2. **Widths that were the theme's become the layout's.** The starters set spans and
   offsets in their page and template layouts (for example the gallery of pairs: 8 columns
   moved 2 from `md`, 12 on a phone), which the editor sees and changes in Layout.
3. **Edge to edge is a choice of layout, of a container or fragment:** its width is
   `content` (at the theme's reading width, centred), `band` (its background from edge to
   edge, its content at the reading width) or `full` (all of it from edge to edge). Pieces
   at the page's root take `content` unless they say otherwise; a container inside another
   fills it. The page root itself is always the whole width. Set in Layout mode, kept in the
   layout tab (`width` column).

## Not in scope

- A width for a single component (it takes its container's grid).
- Changing how a page looks: each starter page should look as it does now, with the
  widths now in its layout.

## Tasks

- [x] T001 `width` in layout rows, written by the author's layout operation; containers and fragments render `--width-<w>`; the root at full width
- [x] T002 Layout mode: a container's or fragment's width, chosen next to its columns
- [x] T003 The lint over theme CSS: no box rules on a component's own element
- [x] T004 The restaurant starter moved to layouts (templates with bands, pages with spans and offsets), checked in the browser on a computer and a phone
- [x] T005 The other eight starters the same way
- [x] T006 Drive sites made from a starter keep the starter's layouts (the components' ids mapped after the Docs are named)

## As built (2026-11-23)

- Widths: `width` column of a layout tab; the root's row has no gutter at its edges; pieces at
  the root default to `content`; a `band` or `full` container inside another reaches the
  screen's edges (`styles.js`, `grid-adapters.js`). Layout mode shows the choice on a
  container or fragment, the page's own containers included.
- Bands are containers: the clean theme's `band-dark`, `band-soft`, `band-accent` and the
  NGO theme's `river` and `wave-foot` are container variations (a theme may declare them);
  a band inside a band takes the outer one's colour and room.
- The starters use nested containers where a page has its own bands or wide photos;
  narrow pieces carry ids and spans (`md:8` moved 2, some `lg:6` moved 3).
- A Drive site made from a starter has its Docs' pieces named as the starter names them
  right after it is written (`starter-names.js`), so its layouts apply.
- `theme-box.test.js` fails on a theme rule that sets a component's width or side margins.
  Senda follows it too (2026-11-23): its templates give the header, the hero area and the
  footer the whole width, and its theme holds their rows at its "wide" width.
- Two bugs found on the way: inserting after a page's own container went inside it (fixed
  in `containers.js`), and the page editor drew no box for a page's containers.
