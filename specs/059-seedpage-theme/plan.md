# Implementation Plan: The seedpage theme

**Branch**: `059-seedpage-theme` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

## Summary

A child theme of `launch`: a manifest with the brand's tokens, one palette and its contrast
pairs, and one stylesheet with the cover, the tile mark, inline code and links. No code in
`src/`: themes are found by folder, and the palette, contrast and layout tests already run over
every theme.

## Technical Context

- Plain CSS and a `theme.json` manifest (`docs/design/themes.md`).
- Tests: `src/theme-palettes.test.js` (contrast per palette), the layout lint over themes
  (feature 036), the starters test. `npm run lighthouse` measures starters only, so the product
  starter is measured once on this theme by hand (`npm run lighthouse` with the theme set in a
  copy) and the result noted.

## Constitution Check

- Test-first: the existing theme tests pick the new folder up; a test asserting the theme
  extends `launch` and keeps its variants is written first and seen failing.
- No secrets, no network, no new dependency. Texts: none shown in the interface besides the
  palette label (in the manifest, en and pt-BR, like every theme).

## Colors

| Token | Value | Why |
|---|---|---|
| `color-primary` | `#13733e` | the logo green darkened to 5.7:1 on white |
| `color-brand` | `#1f9d55` | the logo green, marks only |
| `color-dark` | `#06140d` | the forest cover, bands and footer |
| `color-accent` | `#5ee08f` | light green, readable on the dark |
| `color-surface` | `#f1f7f3` | the green-tinted surface |

Ratios are checked by the contrast test, not by hand.

## Files

```text
themes/seedpage/theme.json
themes/seedpage/css/seedpage.css
src/themes.test.js        (the seedpage theme extends launch)
docs/design/website.md    (iteration 2: the theme decided)
README.md                 (themes list, if it names them)
```
