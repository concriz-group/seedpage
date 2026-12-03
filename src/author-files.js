'use strict';

/** The author interface's files (`author/`), read once, and its texts in an author's language. */

const fs = require('fs');
const path = require('path');
const { createTranslator } = require('./i18n');
const { CATALOGS, shippedLanguages } = require('./locales');
const { languageNames } = require('./site-languages');

const DIR = path.join(__dirname, '..', 'author');

/** The content type of each kind of file the interface serves. */
const AUTHOR_TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

/** authorFiles(dir) -> { name: content } of the interface's files */
function authorFiles(dir = DIR) {
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => path.extname(f) in AUTHOR_TYPES).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
}

/** authorTexts(lang, catalogs) -> { lang, messages, languages }: the interface's, the components' and the page warnings' texts, in that language or its fallbacks; the languages it can be shown in, English first */
function authorTexts(lang, catalogs = CATALOGS) {
  const t = createTranslator({ catalogs, locale: lang });
  const keys = Object.keys(catalogs.en.messages).filter((k) => k.startsWith('author.') || k.startsWith('component.') || k.startsWith('editor.warning.'));
  return { lang: t.locale, messages: Object.fromEntries(keys.map((k) => [k, t.raw(k)])), languages: languageNames(shippedLanguages(catalogs)) };
}

module.exports = { AUTHOR_TYPES, authorFiles, authorTexts };
