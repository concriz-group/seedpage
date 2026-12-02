# Quickstart

1. `npm run test:coverage` passes. The demo build without a base path is byte-identical to
   before (golden comparison).
2. Set the Senda `site.config` `domain` to `https://concriz-sistemas.github.io/senda-site`.
3. Publish from the toolbar. `main` gets `docs/`, `docs/.nojekyll` and
   `.cms/build-state.json`. Enable Pages on `main`, `/docs`.
4. Open `https://concriz-sistemas.github.io/senda-site/`:
   - every page loads with zero failed requests (browser network panel);
   - search works;
   - `/senda-site/build-state.json` returns 404.
5. Change one Doc, then Publish: only the affected pages are rebuilt.
