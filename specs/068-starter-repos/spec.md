# Feature Specification: A repository per starter

**Feature Branch**: `068-starter-repos` (work goes straight to `main`)
**Created**: 2026-12-02
**Status**: Draft
**Input**: "Separate the starters into their own repositories, all named the same way, each with its own demo address."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Each starter is a site of its own (Priority: P1)

Someone looking at SeedPage opens `concriz-group/seedpage-starter-restaurant`: a SeedPage
site (its `conf/` and `content/`, as SeedPage writes a site kept on GitHub), a README that
says what it is and how to open it, and its demo live at
`https://concriz-group.github.io/seedpage-starter-restaurant/`. Every starter has the same
layout and the same naming: `seedpage-starter-<name>`.

**Independent Test**: Build the repositories' contents for all starters: each has
`conf/site.json` with its demo address, `content/`, `README.md`, and `docs/` with the built
demo for that address.

**Acceptance Scenarios**:

1. **Given** the ten starters, **When** the repositories' contents are built, **Then** there
   are ten folders named `seedpage-starter-<name>`, each a complete site folder plus `docs/`.
2. **Given** a starter unchanged, **When** it is built twice, **Then** the contents are byte
   for byte the same (component ids and images do not change between runs).
3. **Given** the demo, **When** it is opened or measured, **Then** its pages are under the
   repository's address and score 100 on Lighthouse (indexed like any site, so the SEO
   score holds).

### User Story 2 - One source, kept in step (Priority: P1)

A change to a starter, a theme or a component in the product reaches the starter's
repository and its demo without anyone copying files: the product's CI rebuilds every
starter repository on `main` and pushes only what changed, as `SeedPage <hello@seedpage.uk>`.

**Independent Test**: Change a starter's text on `main`; the workflow pushes one commit to
that starter's repository and none to the others.

### User Story 3 - One gallery leads to them (Priority: P2)

The starter gallery (product Pages, linked from seedpage.uk) shows one card per starter
leading to that starter's own demo address, and the README lists every repository and demo.

## Requirements *(mandatory)*

- **FR-001**: Repository name `seedpage-starter-<name>`, `<name>` the starter's folder name;
  description "SeedPage starter: <title>, <description>", homepage its demo address.
- **FR-002**: Contents: the site folder SeedPage writes for a starter (`starterFolder`) with
  the demo address as `domain`, a README, and `docs/` with the build plus
  `.nojekyll`.
- **FR-003**: Deterministic contents: component ids derived from the starter and order.
- **FR-004**: The source of truth stays `starters/` in the product; the repositories are
  written only by the product's CI (each through its own deploy key).
- **FR-005**: The gallery links to each repository's demo; it no longer hosts the demos.

## Success Criteria *(mandatory)*

- **SC-001**: Ten public repositories, same layout and naming, each demo answering at its
  address.
- **SC-002**: A starter change on `main` reaches its repository with no manual step.
- **SC-003**: Every demo page keeps Lighthouse 100.

## Assumptions

- Owner `concriz-group`; demos on GitHub Pages (`main`, `/docs`).
- The starters' photos are part of each repository (as a site made from the starter has).
