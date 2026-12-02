'use strict';

/** The one escaping rule for text and attribute values in generated HTML. */
const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const decodeEntities = (s) =>
  String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Text of an HTML fragment: tags dropped, entities decoded, spaces collapsed. */
const htmlToText = (html) => decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const OPENS = /<(pre|textarea)\b/gi;
const CLOSES = /<\/(pre|textarea)>/gi;

/** HTML moved right by `pad` for reading; the lines inside a <pre> or <textarea> stay as written, since there spaces show. */
function indentHtml(html, pad = '  ') {
  let open = 0;
  return String(html)
    .split('\n')
    .map((line) => {
      const out = open > 0 || line === '' ? line : pad + line;
      open = Math.max(0, open + (line.match(OPENS) || []).length - (line.match(CLOSES) || []).length);
      return out;
    })
    .join('\n');
}

module.exports = { escapeHtml, decodeEntities, htmlToText, indentHtml };
