'use strict';

/**
 * Where a translation of SeedPage is kept (docs/translating.md): the draft in SeedPage home
 * (`translations/<tag>.json`, the rows' values), and, once complete, the language's file in
 * this copy's `locales/`, offered from the next start.
 */

const fs = require('fs');
const path = require('path');
const { canonicalizeTag } = require('./i18n');
const { translationRows, checkTranslation, toCatalog } = require('./translation');
const { languageNames } = require('./site-languages');
const { shippedLanguages } = require('./locales');

const refusal = (code, details = {}) => Object.assign(new Error(code), { code, details });

/** createTranslationFiles({ draftsDir, localesDir, catalogs }) -> { languages(), view(lang), save(lang, values), install(lang), file(lang) } */
function createTranslationFiles({ draftsDir, localesDir, catalogs }) {
  const tagOf = (lang) => {
    const tag = canonicalizeTag(String(lang || ''));
    if (!tag || tag.toLowerCase() === 'en') throw refusal('invalid_language');
    return tag;
  };
  const draftFile = (tag) => path.join(draftsDir, `${tag}.json`);
  const draft = (tag) => {
    try {
      return JSON.parse(fs.readFileSync(draftFile(tag), 'utf8'));
    } catch {
      return {};
    }
  };
  // the rows' values: the shipped text under the draft's
  const values = (tag) => Object.fromEntries(translationRows(catalogs, tag, draft(tag)).rows.map((r) => [r.id, r.value]));

  return {
    /** the shipped languages and the drafts begun, each by its own name */
    languages() {
      const begun = fs.existsSync(draftsDir) ? fs.readdirSync(draftsDir).filter((f) => f.endsWith('.json')).map((f) => path.basename(f, '.json')) : [];
      return { shipped: languageNames(shippedLanguages(catalogs)), drafts: languageNames(begun.filter((t) => !(t in catalogs))) };
    },
    view(lang) {
      const tag = tagOf(lang);
      const view = translationRows(catalogs, tag, draft(tag));
      return { ...view, name: languageNames([tag])[0].name, ...checkTranslation(catalogs, tag, values(tag)) };
    },
    /** save(lang, { id: text }) -> what is missing and wrong now; only rows of the page are kept */
    save(lang, changed = {}) {
      const tag = tagOf(lang);
      const ids = new Set(translationRows(catalogs, tag).rows.map((r) => r.id));
      const next = { ...draft(tag), ...Object.fromEntries(Object.entries(changed).filter(([id, text]) => ids.has(id) && typeof text === 'string')) };
      fs.mkdirSync(draftsDir, { recursive: true });
      fs.writeFileSync(draftFile(tag), `${JSON.stringify(next, null, 2)}\n`);
      const view = translationRows(catalogs, tag, next);
      return { done: view.done, total: view.total, ...checkTranslation(catalogs, tag, values(tag)) };
    },
    /** install(lang) -> { file }: the complete language written into this copy of SeedPage */
    install(lang) {
      const tag = tagOf(lang);
      const check = checkTranslation(catalogs, tag, values(tag));
      if (check.missing.length || check.problems.length) throw refusal('incomplete', { missing: check.missing.length, problems: check.problems.length });
      const file = path.join(localesDir, `${tag}.json`);
      fs.writeFileSync(file, `${JSON.stringify(toCatalog(catalogs, tag, values(tag)), null, 2)}\n`);
      return { file };
    },
    /** file(lang) -> { name, body }: the language's file as it is now, to send to the project */
    file(lang) {
      const tag = tagOf(lang);
      return { name: `${tag}.json`, body: `${JSON.stringify(toCatalog(catalogs, tag, values(tag)), null, 2)}\n` };
    },
  };
}

module.exports = { createTranslationFiles };
