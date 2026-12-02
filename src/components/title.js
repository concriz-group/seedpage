'use strict';

const { renderTemplate } = require('./render-template');

/** `title (3, underline)`: the first number variant is the heading level. */
function prepare(block) {
  const warnings = [];
  const numeric = block.variants.find((v) => /^\d+$/.test(v));
  let level = 2;
  if (numeric !== undefined) {
    if (Number(numeric) >= 1 && Number(numeric) <= 6) level = Number(numeric);
    else warnings.push({ code: 'invalid_title_level', value: numeric });
  }
  const cell = (block.rows?.[0] || [])[0];
  return {
    block: { ...block, level, text: cell?.text || '', variants: block.variants.filter((v) => v !== numeric) },
    warnings,
  };
}

const render = (b, { templates } = {}) => renderTemplate(b, 'title', { level: b.level || 2, text: b.text || '', anchor: b.anchor || '' }, templates);

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'row',
  fields: [{ name: 'title', kind: 'text', required: true }],
  variants: ['1', '2', '3'],
  example: [['Our adventures']],
};

module.exports = { name: 'title', editor, prepare, render, css: '' };
