# Feature Specification: Software product starter

**Feature Branch**: `051-product-starter`
**Created**: 2026-11-26
**Status**: Done

## Context

The nine starters cover local businesses, a blog, a portfolio and a non-profit. Nobody launching
an app or a software product finds a starting point, and the SeedPage website itself
(`docs/design/website.md`, iteration 2) is that kind of site. It is made from this starter, like
any other person's site would be.

## User Scenarios & Testing

### User Story 1: Start a product site (P1)

A person picks "Orbit" (segment "software") in the wizard and gets a product site: a dark cover
with the product's screen, numbers, feature tiles, screens beside their words, a customer quote,
questions, a call to action, a pricing page from a plans spreadsheet, a getting started guide
with its contents, and news posts.

**Acceptance Scenarios**:

1. **Given** the starter in English or Portuguese, alone or together, **When** it is built,
   **Then** every page is published with no warnings (the starters test).
2. **Given** the starter's pages, **When** Lighthouse measures them, **Then** they score 100 in
   the four categories (the CI job).
3. **Given** each colour combination of its theme, **Then** the theme's contrast pairs hold.
4. **Given** the theme's styles, **Then** none changes a component's box (the layout owns it).

## Requirements

- **FR-001**: A starter `product` in en and pt-BR, built only from catalog components, its own
  templates (home, page, article) and fragments (header with the menu and the language
  switcher, a dark footer as a band).
- **FR-002**: A theme `launch` extending `clean`, Inter self-hosted, five palettes, contrast
  pairs, variants `hero (product)`, `title (eyebrow)`, `cards (features)`, `columns (showcase)`,
  `products (tiers)`, `quote (big)`.
- **FR-003**: The images are screens of a made-up app drawn for SeedPage (no photos to credit).
- **FR-004**: The prices come from a `plans` data collection, each plan's button its link.

## Success Criteria

- **SC-001**: Ten starters build with no warnings and score 100 on Lighthouse.
- **SC-002**: The SeedPage website can be created from it in the wizard.
