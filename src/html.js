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

// what a reader of the page does not read as its content
const UNREAD = /<(script|style|template|noscript|svg|nav|button)\b[\s\S]*?<\/\1>/gi;
const LINE = '\u0000';
const BLOCK = /<\/?(p|h[1-6]|li|dt|dd|tr|blockquote|figcaption|pre|div|section|article|aside|header|footer|table|ul|ol|dl|details|summary|br|hr)\b[^>]*>/gi;

/**
 * readableText(pageHtml) -> the text of a page's main content as a reader sees it: a line per
 * block (paragraph, heading, list item, table row), menus, scripts and buttons left out, and a
 * line said again right after itself kept once.
 */
function readableText(html) {
  const page = String(html || '');
  const start = page.search(/<main\b/i);
  const end = page.lastIndexOf('</main>');
  const body = start >= 0 && end > start ? page.slice(start, end) : page;
  // a code block's lines are its own: kept through the spaces collapsed around them
  const kept = body.replace(/<pre\b[\s\S]*?<\/pre>/gi, (pre) => pre.replace(/\n/g, LINE));
  const lines = kept.replace(/\s+/g, ' ').replace(UNREAD, ' ').replace(BLOCK, '\n').split('\n').map(htmlToText).filter(Boolean);
  return lines.filter((line, i) => line !== lines[i - 1]).join('\n').split(LINE).join('\n');
}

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

module.exports = { escapeHtml, decodeEntities, htmlToText, readableText, indentHtml };
