'use strict';

/**
 * A starter page model as HTML that Google Drive converts into a Google Doc:
 * headings, paragraphs with links, rules, and component tables whose first row
 * names the component. Drive turns it into the same structure SeedPage parses.
 */

const { escapeHtml } = require('./html');

const columnsOf = (rows) => Math.max(1, ...rows.map((r) => r.length));

function inline(item, { hrefOf }) {
  if (item && typeof item === 'object' && 'link' in item) return `<a href="${escapeHtml(hrefOf(item))}">${escapeHtml(item.link)}</a>`;
  return escapeHtml(String(item ?? ''));
}

function cell(value, ctx) {
  if (value && typeof value === 'object' && 'image' in value) return `<img src="${escapeHtml(ctx.imageSrc(value.image))}" alt="${escapeHtml(value.alt || value.image)}">`;
  if (value && typeof value === 'object' && 'list' in value) return `<ul>${value.list.map((item) => `<li>${inline(item, ctx)}</li>`).join('')}</ul>`;
  if (value && typeof value === 'object' && 'title' in value) {
    const title = value.level ? `<h${value.level}>${escapeHtml(value.title)}</h${value.level}>` : `<p><b>${escapeHtml(value.title)}</b></p>`;
    return `${title}${value.text ? `<p>${escapeHtml(value.text)}</p>` : ''}`;
  }
  return inline(value, ctx);
}

function table(name, variants, rows, ctx) {
  const columns = columnsOf(rows);
  const head = variants.length ? `${name} (${variants.join(', ')})` : name;
  const body = rows.map((row) => `<tr>${Array.from({ length: columns }, (_, i) => `<td>${cell(row[i] ?? '', ctx)}</td>`).join('')}</tr>`);
  return `<table border="1"><tr><td colspan="${columns}">${escapeHtml(head)}</td></tr>${body.join('')}</table>`;
}

/** modelHtml(model, { hrefOf, imageSrc }) -> HTML for Drive's conversion */
function modelHtml(model, ctx) {
  const parts = (model.content || []).map((item) => {
    for (const level of ['h1', 'h2', 'h3']) if (level in item) return `<${level}>${[].concat(item[level]).map((x) => inline(x, ctx)).join('')}</${level}>`;
    if ('p' in item) return `<p>${[].concat(item.p).map((x) => inline(x, ctx)).join('')}</p>`;
    if (item.hr) return '<hr>';
    return table(item.name, item.variants || [], item.rows || [], ctx);
  });
  if (model.metadata) parts.push(table('metadata', [], model.metadata, ctx));
  return `<html><head><meta charset="utf-8"></head><body>${parts.join('\n')}</body></html>`;
}

module.exports = { modelHtml };
