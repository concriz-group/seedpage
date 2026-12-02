# Feature Specification: The seedpage theme

**Feature Branch**: `059-seedpage-theme`
**Created**: 2026-12-01
**Status**: Done

## Context

The SeedPage website (`docs/design/website.md`, iteration 2) is made from the software product
starter (feature 051) like anyone's product site. The owner chose (2026-12-01) a theme of its
own in the brand rather than the `launch` theme's green palette, so the site looks like
SeedPage and not like a starter. The theme ships with SeedPage like the others, so anyone can
pick it, and it shows how a theme extends another.

## User Scenarios & Testing

### User Story 1: A product site in the SeedPage brand (P1)

The site's owner writes `seedpage` in the site settings' theme field. The site keeps every
page and component of the product starter and now wears the brand: the logo's green, a dark
cover in a deep forest tone with the green glow, feature tiles marked with the logo's folded
page, and inline code readable in the guides.

**Independent test**: the product starter built with `theme: seedpage` publishes every page
with no warnings, and its colors pass the contrast pairs.

**Acceptance Scenarios**:

1. **Given** a site on the `launch` theme, **When** its theme setting becomes `seedpage`,
   **Then** every `launch` variant still applies (`hero (product)`, `cards (features)`, ...)
   because the theme extends it.
2. **Given** the theme's colors, **When** the contrast test runs, **Then** white on the
   primary, the primary on the surface, the accent on the dark color and the muted text on
   the surface are 4.5:1 or more.
3. **Given** the theme's styles, **When** the layout lint runs, **Then** none sets a
   component's width (the layout owns the box).
4. **Given** the product starter on this theme, **When** Lighthouse measures its pages,
   **Then** they keep 100 in the four categories.

### Edge Cases

- The logo green (`#1f9d55`) reads at only 3.5:1 on white: it is used for marks and on the
  dark color, never for text or buttons on white. Text and buttons use a darker green.
- A person who changes the palette in the settings: the theme has one combination of its
  own, the brand's.

## Requirements

- **FR-001**: A theme `seedpage` in `themes/seedpage/` extending `launch`, with no font of
  its own (Inter from `launch`).
- **FR-002**: Tokens from the logo: a primary green for text and buttons at 4.5:1 or more on
  white and on the surface, the logo green kept as a decorative token, a forest-dark color for
  the cover, the dark bands and the footer, a light green accent readable on it, and a
  green-tinted surface. One palette, "SeedPage", holding them.
- **FR-003**: The cover (`hero (product)`): the dark forest tone, the green glow and a faint
  field of dots behind the words, emphasized words of the heading in the accent.
- **FR-004**: Feature tiles (`cards (features)`): the logo's folded page as their mark in
  place of the gradient square.
- **FR-005**: Inline code: a green-tinted background and a monospace font, so commands in
  the guides read as commands.
- **FR-006**: Links in the text underlined in the primary green; the header's call to action
  and the eyebrow line in the brand green.
- **FR-007**: No component box changed: only colors, backgrounds, marks and type.

## Success Criteria

- **SC-001**: The theme passes the contrast and layout tests with the rest of the themes.
- **SC-002**: The product starter built on it publishes with no warnings and scores 100 on
  Lighthouse in the four categories.
- **SC-003**: The SeedPage website switches to it from the settings, with no hand edit.

## Assumptions

- A site picks the theme by name in the settings' theme field, as today.
- A starter on this theme is not added: the website is the example.
