# Tasks: The seedpage theme

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: required (constitution IV). The theme test is written and seen failing first.

## Phase 1: User Story 1 - A product site in the SeedPage brand (P1)

- [X] T001 [US1] Test in `src/themes.test.js`: `seedpage` resolves over `base`, `clean`, `launch`; keeps `hero (product)` and `cards (features)`; `color-brand` is the logo green; one palette `seedpage`; publishes Inter from `launch` and its own stylesheet
- [X] T002 [US1] `themes/seedpage/theme.json`: tokens, the "SeedPage" palette, contrast pairs
- [X] T003 [US1] `themes/seedpage/css/seedpage.css`: links, the forest cover with its dots and glow, the eyebrow, the folded-page mark, inline code
- [X] T004 [US1] The product starter built on the theme (a temporary copy, not committed): Lighthouse 100 in the four categories on en and pt-br, home and features

## Phase 2: Polish

- [X] T005 `README.md` themes list and `docs/design/website.md` iteration 2 (the theme decided)
- [X] T006 `npm run test:coverage`, then PR and merge

## Notes from implementation

- Lighthouse on the temporary copy (2026-12-01): 100/100/100/100 on `/en/`, `/en/features/`, `/pt-br/`, `/pt-br/features/`.
