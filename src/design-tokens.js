'use strict';

/** SeedPage's default design tokens; themes and the theme tab of site.config override them. */

const DEFAULT_TOKENS = {
  'color-fg': '#1a1a1a',
  'color-bg': '#ffffff',
  'color-muted': '#5c5c5c',
  'color-line': '#e2e2e2',
  'color-primary': '#245b3a',
  'color-on-primary': '#ffffff',
  'color-surface': '#f6f6f4',
  'font-body': 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
  'font-heading': 'inherit',
  'max-width': '68rem',
  'measure': '34rem', // reading width: ~70 characters
  'radius': '4px',
  'space': '1rem',
  'space-lg': '3rem',
};

module.exports = { DEFAULT_TOKENS };
