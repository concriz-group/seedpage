'use strict';

/**
 * The page grid is a CSS framework's 12-column grid. Layouts are stored neutral
 * (breakpoint -> span, hidden breakpoints); an adapter turns them into that
 * framework's classes and writes the grid CSS for the theme's breakpoints.
 */

const COLUMNS = 12;

const ADAPTERS = {
  bootstrap: {
    breakpoints: { base: 0, sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 },
    row: 'row',
    span: (bp, n) => (bp === 'base' ? `col-${n}` : `col-${bp}-${n}`),
    hide: (bp) => (bp === 'base' ? 'd-none' : `d-${bp}-none`),
    show: (bp) => (bp === 'base' ? 'd-block' : `d-${bp}-block`),
    offset: (bp, n) => (bp === 'base' ? `offset-${n}` : `offset-${bp}-${n}`),
  },
  tailwind: {
    breakpoints: { base: 0, sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 },
    row: 'grid grid-cols-12',
    span: (bp, n) => (bp === 'base' ? `col-span-${n}` : `${bp}:col-span-${n}`),
    hide: (bp) => (bp === 'base' ? 'hidden' : `${bp}:hidden`),
    show: (bp) => (bp === 'base' ? 'block' : `${bp}:block`),
    offset: (bp, n) => { const cls = n ? `col-start-${n + 1}` : 'col-start-auto'; return bp === 'base' ? cls : `${bp}:${cls}`; },
  },
};

const PX = /^(\d+)px$/;

/**
 * gridOf(themeGrid) -> { name, breakpoints: [{ name, px }], warnings }
 * themeGrid is the theme's `grid`: "bootstrap", or { use, breakpoints: { xl: "1280px" } }.
 */
function gridOf(themeGrid = 'bootstrap') {
  const spec = typeof themeGrid === 'string' ? { use: themeGrid } : themeGrid || {};
  const warnings = [];
  let name = spec.use || 'bootstrap';
  if (!ADAPTERS[name]) {
    warnings.push({ code: 'unknown_grid_adapter', name });
    name = 'bootstrap';
  }
  const px = { ...ADAPTERS[name].breakpoints };
  for (const [bp, value] of Object.entries(spec.breakpoints || {})) {
    const m = String(value).match(PX);
    if (!(bp in px) || bp === 'base' || !m) warnings.push({ code: 'invalid_grid_breakpoint', name: bp, value: String(value) });
    else px[bp] = Number(m[1]);
  }
  const breakpoints = Object.entries(px)
    .map(([bp, value]) => ({ name: bp, px: value }))
    .sort((a, b) => a.px - b.px);
  return { name, breakpoints, warnings };
}

/** The classes of a grid's row (a container's children sit in it). */
const rowClass = (grid) => ADAPTERS[grid.name].row;

/**
 * columnClasses(grid, { spans, offsets, hidden }) -> the classes of one child of a row:
 * its span and offset from each breakpoint where they are set (12 and none below the first), and the
 * breakpoints where it is hidden. Nothing is repeated that the breakpoint below already says.
 */
function columnClasses(grid, { spans = {}, offsets = {}, hidden = [] } = {}) {
  const adapter = ADAPTERS[grid.name];
  const classes = [];
  let span = null;
  let offset = 0;
  let visible = true;
  for (const { name } of grid.breakpoints) {
    const next = spans[name] ?? (span === null ? COLUMNS : span);
    if (next !== span) classes.push(adapter.span(name, next));
    span = next;
    const shift = offsets[name] ?? offset;
    if (shift !== offset) classes.push(adapter.offset(name, shift));
    offset = shift;
    const show = !hidden.includes(name);
    if (show !== visible) classes.push(show ? adapter.show(name) : adapter.hide(name));
    visible = show;
  }
  return classes.join(' ');
}

const escape = (cls) => cls.replace(/:/g, '\\:');
const percent = (n) => `${Number(((n / COLUMNS) * 100).toFixed(6))}%`;

const BASE_CSS = {
  bootstrap: `.row { display: flex; flex-wrap: wrap; margin-inline: calc(var(--grid-gutter) / -2); }
.row > * { flex-shrink: 0; width: 100%; max-width: 100%; padding-inline: calc(var(--grid-gutter) / 2); }`,
  tailwind: `.grid { display: grid; column-gap: var(--grid-gutter); }
.grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }`,
};


function rulesAt(grid, bp) {
  const adapter = ADAPTERS[grid.name];
  const rules = [];
  for (let n = 1; n <= COLUMNS; n += 1) {
    const cls = escape(adapter.span(bp, n));
    rules.push(grid.name === 'bootstrap' ? `.${cls} { flex: 0 0 auto; width: ${percent(n)}; }` : `.${cls} { grid-column: span ${n} / span ${n}; }`);
  }
  for (let n = 0; n < COLUMNS; n += 1) {
    const cls = escape(adapter.offset(bp, n));
    rules.push(grid.name === 'bootstrap' ? `.${cls} { margin-left: ${n ? percent(n) : '0'}; }` : `.${cls} { grid-column-start: ${n ? n + 1 : 'auto'}; }`);
  }
  rules.push(`.${escape(adapter.hide(bp))} { display: none; }`, `.${escape(adapter.show(bp))} { display: block; }`);
  return rules.join('\n');
}

/** gridCss(grid) -> the CSS of the grid's row, spans and visibility, for every breakpoint. */
function gridCss(grid) {
  const blocks = grid.breakpoints.map(({ name, px }) => {
    const rules = rulesAt(grid, name);
    return px === 0 ? rules : `@media (min-width: ${px}px) {\n${rules.replace(/^/gm, '  ')}\n}`;
  });
  const row = `.${ADAPTERS[grid.name].row.split(' ')[0]}`;
  // the page's root is the whole width, with no gutter at its edges; a band's content at the reading width (feature 036)
  const widths = `.page-root > ${row} { margin-inline: 0; column-gap: 0; }
.page-root > ${row} > * { padding-inline: 0; }
.container--width-band > ${row}, .fragment--width-band > ${row} { max-width: calc(var(--max-width) + 2 * var(--space)); margin-inline: auto; padding-inline: var(--space); }`;
  return [':root { --grid-gutter: var(--space, 1rem); }', BASE_CSS[grid.name], widths, ...blocks].join('\n\n');
}

module.exports = { gridOf, rowClass, columnClasses, gridCss, COLUMNS, ADAPTERS };
