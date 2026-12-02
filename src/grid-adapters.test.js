'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { gridOf, rowClass, columnClasses, gridCss } = require('./grid-adapters');

const names = (grid) => grid.breakpoints.map((b) => `${b.name}:${b.px}`);

test('gridOf: Bootstrap by default, Tailwind by name, breakpoints from the framework', () => {
  assert.deepStrictEqual(names(gridOf()), ['base:0', 'sm:576', 'md:768', 'lg:992', 'xl:1200', 'xxl:1400']);
  assert.deepStrictEqual(names(gridOf('tailwind')), ['base:0', 'sm:640', 'md:768', 'lg:1024', 'xl:1280', '2xl:1536']);
  assert.deepStrictEqual(gridOf().warnings, []);
});

test('gridOf: a theme changes breakpoints; unknown adapters and bad values warn', () => {
  const grid = gridOf({ use: 'bootstrap', breakpoints: { xl: '1280px', md: 'wide', zz: '10px', base: '5px' } });
  assert.strictEqual(grid.breakpoints.find((b) => b.name === 'xl').px, 1280);
  assert.deepStrictEqual(grid.warnings, [
    { code: 'invalid_grid_breakpoint', name: 'md', value: 'wide' },
    { code: 'invalid_grid_breakpoint', name: 'zz', value: '10px' },
    { code: 'invalid_grid_breakpoint', name: 'base', value: '5px' },
  ]);
  const unknown = gridOf({ use: 'foundation' });
  assert.strictEqual(unknown.name, 'bootstrap');
  assert.deepStrictEqual(unknown.warnings, [{ code: 'unknown_grid_adapter', name: 'foundation' }]);
  assert.strictEqual(gridOf(null).name, 'bootstrap');
});

test('columnClasses: 12 by default, spans mobile first, hidden breakpoints toggled', () => {
  const bootstrap = gridOf();
  assert.strictEqual(columnClasses(bootstrap), 'col-12');
  assert.strictEqual(columnClasses(bootstrap, { spans: { md: 6, lg: 4 } }), 'col-12 col-md-6 col-lg-4');
  assert.strictEqual(columnClasses(bootstrap, { spans: { md: 6, lg: 6 } }), 'col-12 col-md-6');
  assert.strictEqual(columnClasses(bootstrap, { hidden: ['base', 'sm'] }), 'col-12 d-none d-md-block');
  assert.strictEqual(columnClasses(bootstrap, { hidden: ['lg'] }), 'col-12 d-lg-none d-xl-block');
  const tailwind = gridOf('tailwind');
  assert.strictEqual(columnClasses(tailwind, { spans: { md: 6 }, hidden: ['base'] }), 'col-span-12 hidden sm:block md:col-span-6');
  assert.strictEqual(columnClasses(bootstrap, { spans: { lg: 10 }, offsets: { lg: 1, xl: 2 } }), 'col-12 col-lg-10 offset-lg-1 offset-xl-2');
  assert.strictEqual(columnClasses(bootstrap, { offsets: { md: 2, lg: 0 } }), 'col-12 offset-md-2 offset-lg-0');
  assert.strictEqual(columnClasses(tailwind, { spans: { md: 8 }, offsets: { md: 2, lg: 0 } }), 'col-span-12 md:col-span-8 md:col-start-3 lg:col-start-auto');
  assert.strictEqual(rowClass(bootstrap), 'row');
  assert.strictEqual(rowClass(tailwind), 'grid grid-cols-12');
});

test('gridCss: rules for every span and breakpoint, media queries at the theme widths', () => {
  const css = gridCss(gridOf({ use: 'bootstrap', breakpoints: { xl: '1280px' } }));
  assert.match(css, /\.col-6 \{ flex: 0 0 auto; width: 50%; \}/);
  assert.match(css, /@media \(min-width: 1280px\) \{\n  \.col-xl-1 \{/);
  assert.match(css, /\.d-md-none \{ display: none; \}/);
  assert.match(css, /\.offset-lg-1 \{ margin-left: 8.333333%; \}/);
  assert.match(css, /\.offset-0 \{ margin-left: 0; \}/);
  assert.match(css, /\.col-4 \{ flex: 0 0 auto; width: 33.333333%; \}/);
  const tw = gridCss(gridOf('tailwind'));
  assert.match(tw, /\.md\\:col-span-6 \{ grid-column: span 6 \/ span 6; \}/);
  assert.match(tw, /\.grid-cols-12 \{/);
});

test('gridCss: the page root without a gutter at its edges, a band\'s content at the reading width', () => {
  const { gridOf, gridCss } = require('./grid-adapters');
  const css = gridCss(gridOf('tailwind'));
  assert.match(css, /\.page-root > \.grid \{ margin-inline: 0; column-gap: 0; \}/);
  assert.match(css, /\.container--width-band > \.grid/);
});
