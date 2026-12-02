'use strict';

const { renderTemplate } = require('./render-template');

const render = (b, { templates } = {}) => renderTemplate(b, 'separator', {}, templates);

const css = `
.separator { border: 0; border-top: 1px solid var(--color-line); margin: var(--space-lg) 0; }
`;

/** What editors see in the component catalog. */
const editor = { group: 'layout', fields: [], variants: [], example: [] };

module.exports = { name: 'separator', editor, render, css };
