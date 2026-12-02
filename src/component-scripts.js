'use strict';

/**
 * Component scripts, as blocks in Adobe EDS: `<name>/<name>.js` in a component
 * folder exports `decorate(block)`, called in the browser for every element of
 * that component on pages that use it. The highest layer's script wins. Each
 * script gets a small generated loader, so pages need no inline script.
 */

const { escapeHtml } = require('./html');
const { slugify } = require('./doc-content');
const { publishFiles } = require('./theme-output');

const SCRIPT_FILE = /^([^/.]+)\/([^/.]+)\.js$/i;

/** "notice/notice.js" -> "notice"; null for any other path */
function scriptName(path) {
  const m = String(path).match(SCRIPT_FILE);
  const [folder, file] = m ? [slugify(m[1]), slugify(m[2])] : [];
  return folder && folder === file ? folder : null;
}

/** publishComponentScripts([{ name, source }] lowest layer first) -> { files, byName: { name: { path, integrity } } } */
function publishComponentScripts(sources) {
  const winners = new Map(sources.map((s) => [s.name, s]));
  const modules = publishFiles('/assets/components', [...winners.values()].map((s) => ({ key: s.name, rel: `${s.name}.js`, bytes: Buffer.from(String(s.source)) })));
  const loaders = publishFiles(
    '/assets/components',
    [...winners.keys()].map((name) => ({
      key: name,
      rel: `${name}.loader.js`,
      bytes: Buffer.from(`import decorate from './${modules.byEntry[name].path.split('/').pop()}';\nfor (const block of document.querySelectorAll('.${name}')) decorate(block);\n`),
    }))
  );
  return { files: [...modules.files, ...loaders.files], byName: loaders.byEntry };
}

/** Module tags for the components a page uses (names include every name of a chain). */
function componentScriptTags(used, byName) {
  return [...used]
    .filter((name) => byName[name])
    .map((name) => `<script type="module" src="${escapeHtml(byName[name].path)}" integrity="${escapeHtml(byName[name].integrity)}"></script>`)
    .join('\n');
}

/** Component scripts of a resolved theme, the base of the chain first so extending themes win. */
function themeScripts(theme) {
  const rank = (file) => theme.chain.indexOf(file.split('/')[0]);
  return [...theme.files.keys()]
    .map((file) => ({ file, m: file.match(/^[^/]+\/components\/(.+)$/) }))
    .filter(({ m }) => m && scriptName(m[1]))
    .sort((a, b) => rank(a.file) - rank(b.file))
    .map(({ file, m }) => ({ name: scriptName(m[1]), source: String(theme.files.get(file)), origin: { file } }));
}

module.exports = { scriptName, publishComponentScripts, componentScriptTags, themeScripts };
