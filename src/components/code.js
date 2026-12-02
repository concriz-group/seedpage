'use strict';

/**
 * Code: a command or a piece of code, shown as written (one line per paragraph, its
 * spaces kept), with its language named and a button that copies it (code.client.js).
 */

const { splitRows } = require('./fields');
const { renderTemplate } = require('./render-template');
const { decodeEntities } = require('../html');
const { highlight } = require('../code-highlight');
const { safe } = require('../component-templates');

const KEYS = new Set(['code', 'language']);
const LINE_END = /<\/(?:p|h[1-6]|li)>|<br\s*\/?>/g;

/** codeLines(cell) -> the cell's text, a line for each paragraph, marks dropped */
function codeLines(cell) {
  if (cell?.kind === 'link') return cell.text || '';
  if (cell?.kind !== 'richtext') return '';
  const lines = String(cell.html || '').split(LINE_END).map((line) => decodeEntities(line.replace(/<[^>]+>/g, '')));
  if (lines.at(-1) === '') lines.pop();
  return lines.join('\n');
}

/** codeFields(block) -> { code, language }: by key, or in order when the rows have none */
function codeFields(block) {
  const f = { code: '', language: '' };
  const { keyed, loose } = splitRows(block, KEYS);
  for (const [key, cell] of keyed) f[key] = key === 'code' ? codeLines(cell) : cell?.text?.trim() || '';
  const [code, language] = loose;
  if (!f.code && code) f.code = codeLines(code);
  if (!f.language && language) f.language = language.text?.trim() || '';
  return f;
}

const render = (b, { t, templates } = {}) => {
  const f = codeFields(b);
  if (!f.code) return '';
  return renderTemplate(b, 'code', { ...f, html: safe(highlight(f.code, f.language)), copy: t('site.code.copy'), copied: t('site.code.copied') }, templates);
};

const css = `
.code { position: relative; margin: var(--space-lg) 0; }
.code__language { font-size: 0.8rem; color: var(--color-muted); margin-bottom: 0.25rem; }
.code__pre { margin: 0; padding: var(--space); overflow-x: auto; border: 1px solid var(--color-line); border-radius: var(--radius); background: color-mix(in srgb, currentColor 5%, transparent); font-size: 0.9rem; line-height: 1.5; }
.code__text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: inherit; white-space: pre; padding: 0; border: 0; border-radius: 0; background: none; color: inherit; }
.code__comment { color: color-mix(in srgb, currentColor 62%, #6b7280); font-style: italic; }
.code__string { color: color-mix(in srgb, currentColor 35%, #0f7a3a); }
.code__keyword { color: color-mix(in srgb, currentColor 35%, #7c3aed); }
.code__key { color: color-mix(in srgb, currentColor 35%, #0b5fc4); }
.code__number { color: color-mix(in srgb, currentColor 35%, #b4441a); }
.code__copy { position: absolute; top: 0; inset-inline-end: 0; font: inherit; font-size: 0.8rem; padding: 0.2em 0.7em; border: 1px solid var(--color-line); border-radius: var(--radius); background: var(--color-bg, Canvas); color: inherit; cursor: pointer; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'keyed',
  fields: [
    { name: 'code', kind: 'code', required: true },
    { name: 'language', kind: 'text' },
  ],
  variants: [],
  example: [['code', 'npm install\nnpm start'], ['language', 'Bash']],
};

module.exports = { name: 'code', editor, render, css, client: 'code.client.js', codeFields, codeLines };
