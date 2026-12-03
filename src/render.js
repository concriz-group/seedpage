'use strict';

/** The page shell around a composed page; the body is the template's components on the grid. */

const { renderNodes } = require('./render-nodes');
const { defaultTranslator, counter } = require('./render-blocks');
const { escapeHtml } = require('./html');
const { cspMeta } = require('./csp');
const { prioritizeFirstImage } = require('./first-image');
const { outlineHeadings } = require('./heading-outline');

const indent = (lines) => lines.split('\n').map((line) => `  ${line}`).join('\n');

/**
 * renderPage({ nodes, head, grid, lang, template, t, path, url, title, templates, language, translations, stylesheet, assetsHead, bodyEnd, hosts, annotate, pieces }) -> HTML
 * translations: [{ tag, path }] of the page's other languages
 * head: the page's <head> tags (head.js); language: { tag, prefix } on a site in several languages;
 * annotate: the author interface's render, which marks each component.
 * pieces: a Map per language and build where the template's fragments are kept once rendered (render-nodes.js).
 */
// the page's translations, where the language switcher's script leads (the switcher's markup is the same on every page)
const translationAttributes = (translations) => translations.map((tr) => ` data-translation-${escapeHtml(tr.tag.toLowerCase())}="${escapeHtml(tr.path)}"`).join('');

function renderPage({ nodes, head, grid, lang = 'en', template = null, t = defaultTranslator(), path = '/', url = null, title = '', templates, language = null, translations = [], stylesheet = '/styles.css', assetsHead = '', bodyEnd = '', hosts, annotate = false, pieces = null }) {
  const ctx = { t, path, nextId: counter(), page: { url, title }, templates, language, grid, annotate, pieces };
  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}"${translationAttributes(translations)}>
<head>
  <meta charset="utf-8">
  ${cspMeta(hosts)}
  <meta name="viewport" content="width=device-width, initial-scale=1">
${indent(head)}
  <link rel="stylesheet" href="${stylesheet}">
${assetsHead}
</head>
<body class="${template ? `template-${escapeHtml(template)}` : ''}">
${outlineHeadings(prioritizeFirstImage(renderNodes(nodes, ctx)))}
${bodyEnd}
</body>
</html>`;
}

module.exports = { renderPage };
