# Feature Specification: Sites in several languages

**Feature Branch**: `multilingual` | **Created**: 2026-10-13 | **Status**: In progress

**Input** (owner, 2026-10-13): a site in two languages, with a language switcher at the
top and translations; Senda as the example. Decisions (owner, same day), following Adobe
EDS (a folder per language, same relative path) and AEM language copies:
- the main language stays at the root (`/`), each other language under `/<tag>/`;
- a translation is the Doc with the same path under `content/pages/<tag>/`; translated
  addresses come later (`translation-of`);
- a page with no translation is not published in that language; the build warns and the
  switcher leads to that language's home.

## User Stories

1. **Translate a page (P1).** The site tab lists the other languages (`languages` = `pt-BR`).
   An editor copies `pages/magazine/skiing` to `pages/pt-br/magazine/skiing` and translates
   it; it is published at `/pt-br/magazine/skiing/` with `<html lang="pt-BR">`, the CMS
   texts (search, menu, breadcrumb, dates) in Portuguese, and links to other pages going
   to their Portuguese versions when they exist.
2. **Switch language (P1).** A `language-switcher` component, placed in the header, shows
   every language by its own name and leads to the same page in that language, or to that
   language's home when the page is not translated.
3. **Per-language header and footer (P1).** `fragments/pt-br/header` replaces `header`
   for Portuguese pages; fragments not translated are shared.
4. **Search engines (P1).** Each page lists its translations (`hreflang`, plus `x-default`
   for the main language); the sitemap lists them too. Each language has its own search
   index, and search returns pages of the visitor's language only.
5. **Lists stay in their language (P2).** `list-pages` folders, the related list, the
   breadcrumb and metadata rules (`/posts/*`) work inside the page's language.
6. **Missing translations (P2).** The build warns, once per language, with the pages of
   the main language that have no translation.

## Requirements

- **FR-001**: Single-language sites are unchanged; a folder named like a language that is
  not listed in `languages` is an ordinary folder.
- **FR-002**: Language tags are BCP 47 (`pt-BR`); their folder and address prefix is the
  lowercase tag (`pt-br`). An invalid tag, or the main language listed again, warns.
- **FR-003**: Adding or removing a page rebuilds the pages whose switcher or alternates
  change (a full build when the site has several languages).
- **FR-004**: The switcher needs no JavaScript, marks the current language
  (`aria-current`) and sets `lang` and `hreflang` on each link.
