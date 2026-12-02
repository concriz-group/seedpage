'use strict';

/**
 * Colours for the `code` component, made at build time so visitors download no script:
 * the text is cut into tokens by a few rules per language and each token wrapped in a
 * span named for its kind (code__string, code__keyword...). Unknown languages stay plain.
 */

const { escapeHtml } = require('./html');

const STRING = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/;
const NUMBER = /-?\b\d+(?:\.\d+)?(?:[a-z%]+)?\b/;
const js = ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'of', 'in', 'new', 'class', 'import', 'export', 'from', 'require', 'async', 'await', 'true', 'false', 'null', 'undefined', 'module'];

// each language: [kind, pattern] tried in order at every position
const RULES = {
  json: [['key', /"(?:[^"\\\n]|\\.)*"(?=\s*:)/], ['string', STRING], ['number', NUMBER], ['keyword', /\b(?:true|false|null)\b/]],
  javascript: [['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//], ['string', /`(?:[^`\\]|\\.)*`/], ['string', STRING], ['keyword', new RegExp(`\\b(?:${js.join('|')})\\b`)], ['number', NUMBER]],
  css: [['comment', /\/\*[\s\S]*?\*\//], ['string', STRING], ['keyword', /@[a-z-]+/], ['key', /[a-z-]+(?=\s*:[^:{]*;)/], ['number', NUMBER]],
  shell: [['comment', /(?:^|(?<=\s))#[^\n]*/], ['string', STRING], ['key', /\$\{?[A-Za-z_]\w*\}?/], ['keyword', /(?:^|(?<=\s))--?[a-z][\w-]*/]],
  html: [['comment', /<!--[\s\S]*?-->/], ['keyword', /\{%-?[\s\S]*?-?%\}|\{\{[\s\S]*?\}\}/], ['keyword', /<\/?[a-zA-Z][\w-]*|\/?>/], ['key', /\b[a-z-]+(?==)/], ['string', STRING]],
};

const ALIASES = { json: 'json', js: 'javascript', javascript: 'javascript', node: 'javascript', css: 'css', bash: 'shell', sh: 'shell', shell: 'shell', zsh: 'shell', terminal: 'shell', html: 'html', liquid: 'html', xml: 'html', svg: 'html' };

/** languageOf("Bash") -> "shell"; null when there are no rules for it */
const languageOf = (label) => ALIASES[String(label || '').trim().toLowerCase().split(/\s+/)[0]] || null;

/** highlight(text, label) -> escaped HTML, tokens of known languages in spans */
function highlight(text, label) {
  const rules = RULES[languageOf(label)];
  if (!rules) return escapeHtml(text);
  const all = new RegExp(rules.map(([, re]) => `(${re.source})`).join('|'), 'g');
  let out = '';
  let at = 0;
  for (const m of text.matchAll(all)) {
    if (!m[0]) continue;
    const kind = rules[m.slice(1).findIndex((g) => g !== undefined)][0];
    out += `${escapeHtml(text.slice(at, m.index))}<span class="code__${kind}">${escapeHtml(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(at));
}

module.exports = { highlight, languageOf };
