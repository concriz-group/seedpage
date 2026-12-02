'use strict';

const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => renderTemplate(b, 'text', { html: safe(b.html || '') }, templates);

const css = '';

module.exports = { name: 'text', render, css };
