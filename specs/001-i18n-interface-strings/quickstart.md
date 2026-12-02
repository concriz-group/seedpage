# Quickstart: validating interface i18n

Prerequisites: `npm ci`.

1. **Gate**: `npm run test:coverage` passes, including the catalog consistency test
   (see `contracts/locale-catalog.md` rules).
2. **Visitor text, pt-BR** (demo site declares `pt-BR`):
   `npm run build:demo` → `dist/index.html` has `<html lang="pt-BR">`, the search button
   reads "Buscar" and the search block carries Portuguese `data-messages`.
3. **Visitor text, en**: run the pipeline test variant that sets the fake site's
   `language` to `en` → same page with English texts and `<html lang="en">`.
4. **No language**: fake site without `language` → English output and a
   `missing_language` warning in the report.
5. **Editor language**: fake site with `language: en`, `editor_language: pt-BR` and a
   missing fragment → report lines in Portuguese, code `missing_fragment` unchanged.
6. **Override**: `messages` tab with `site.search.placeholder = Buscar produtos` → only
   that text changes; an unknown key yields `unknown_message_override`.
7. **CLI**: `node src/build-site.js --locale pt-BR` (no other args) prints the usage in
   Portuguese; `LANG=pt_BR.UTF-8 node src/build-site.js` likewise; `LANG=fr_FR` prints English.
8. **Keywords**: demo `redirects` tab with `de`/`para` and a copy with `from`/`to` produce
   identical `_redirects`.
9. **Browser check**: `npm run preview`, open `preview.html`, type in the search box:
   "1 resultado" / "2 resultados" in pt-BR.
