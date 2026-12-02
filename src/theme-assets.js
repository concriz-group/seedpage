'use strict';

/** Which theme files a page loads, and the tags that load them. */

const { escapeHtml } = require('./html');

const KINDS = ['styles', 'scripts'];

function applies(entry, kind, { template, blocks, optional }) {
  if (entry.scope === 'global') return true;
  if (entry.scope === 'templates') return entry.templates.includes(template);
  if (entry.scope === 'blocks') return entry.blocks.some((b) => blocks.includes(b));
  return (optional[kind] || []).includes(entry.id);
}

/** selectEntries(theme, { template, blocks, optional: { styles, scripts } }) -> { styles, scripts, fonts, warnings } */
function selectEntries(theme, { template, blocks = [], optional = {} }) {
  const page = { template, blocks: [...blocks], optional };
  const out = { fonts: theme.fonts.filter((f) => f.preload), warnings: [] };
  for (const kind of KINDS) {
    out[kind] = theme[kind].filter((e) => applies(e, kind, page));
    const optionalIds = theme[kind].filter((e) => e.scope === 'optional').map((e) => e.id);
    for (const id of optional[kind] || []) {
      if (!optionalIds.includes(id)) out.warnings.push({ code: 'unknown_theme_entry', id, kind });
    }
  }
  return out;
}

const attrs = (pairs) =>
  pairs
    .filter(([, v]) => v !== false && v !== undefined)
    .map(([k, v]) => (v === true ? k : `${k}="${escapeHtml(v)}"`))
    .join(' ');

function scriptTag(entry, file) {
  const mode = entry.load === 'async' ? 'async' : 'type="module"';
  return `<script ${mode} ${attrs([['src', file.path], ['integrity', file.integrity]])}></script>`;
}

function headTags(selection, published) {
  const file = (kind, id) => published[`${kind}:${id}`];
  return [
    ...selection.fonts.map((f) =>
      `<link ${attrs([['rel', 'preload'], ['href', file('fonts', f.id).path], ['as', 'font'], ['type', 'font/woff2'], ['crossorigin', true], ['integrity', file('fonts', f.id).integrity]])}>`
    ),
    ...selection.styles.filter((s) => s.preload).map((s) =>
      `<link ${attrs([['rel', 'preload'], ['href', file('styles', s.id).path], ['as', 'style'], ['integrity', file('styles', s.id).integrity]])}>`
    ),
    ...selection.styles.map((s) =>
      `<link ${attrs([['rel', 'stylesheet'], ['href', file('styles', s.id).path], ['integrity', file('styles', s.id).integrity], ['media', s.media !== 'all' && s.media]])}>`
    ),
    ...selection.scripts.filter((s) => s.position === 'head').map((s) => scriptTag(s, file('scripts', s.id))),
  ].join('\n');
}

function bodyEndTags(selection, published) {
  return selection.scripts
    .filter((s) => s.position === 'body-end')
    .map((s) => scriptTag(s, published[`scripts:${s.id}`]))
    .join('\n');
}

module.exports = { selectEntries, headTags, bodyEndTags, scriptTag };
