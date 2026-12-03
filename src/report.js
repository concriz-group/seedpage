'use strict';

const { createTranslator, placeholdersOf } = require('./i18n');
const { CATALOGS } = require('./locales');

const NOT_FIELDS = new Set(['page', 'code', 'fileId', 'fileType', 'scope']);
const EDITOR_PATH = { sheet: 'spreadsheets', doc: 'document' };
// `file`: a plain file in Drive (a template, a stylesheet), opened in Drive's viewer
const fileUrl = (id, fileType = 'doc') =>
  fileType === 'file' ? `https://drive.google.com/file/d/${id}/view` : `https://docs.google.com/${EDITOR_PATH[fileType] || EDITOR_PATH.doc}/d/${id}/edit`;
const translatorFor = (locale) => createTranslator({ catalogs: CATALOGS, locale });
const asParam = (v) => (Array.isArray(v) ? v.join(', ') : v);

function describeWarning(warning, t) {
  const key = `editor.warning.${warning.code}`;
  const message = t.raw(key);
  const known = message !== key;
  const used = known ? placeholdersOf(message) : new Set();
  const params = Object.fromEntries(Object.entries(warning).map(([k, v]) => [k, asParam(v)]));
  const extra = Object.entries(warning)
    .filter(([k]) => !NOT_FIELDS.has(k) && !used.has(k))
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(' ');
  const text = known ? `${t(key, params)}  [${warning.code}]` : warning.code;
  return extra ? `${text}  ${extra}` : text;
}

function formatReport(report, { t = translatorFor(report.editorLocale), linkTo = fileUrl } = {}) {
  const lines = [
    t(report.full ? 'editor.report.full' : 'editor.report.incremental', {
      count: report.pages.length,
      skipped: report.skipped,
    }),
  ];

  if (report.pieces) lines.push(t('editor.report.pieces', { count: report.pieces }));
  if (report.removed?.length) lines.push(t('editor.report.removed', { paths: report.removed.join(', ') }));

  if (report.warnings.length === 0) {
    lines.push(t('editor.report.noWarnings'));
    return lines.join('\n');
  }

  lines.push(`\n${t('editor.report.warnings', { count: report.warnings.length })}`);
  for (const w of report.warnings) {
    lines.push(`  ${w.page || t('editor.report.siteScope')}  ${describeWarning(w, t)}`);
    if (w.fileId) lines.push(`      ${t('editor.report.fixIn', { url: linkTo(w.fileId, w.fileType) })}`);
  }
  return lines.join('\n');
}

function summarizeSites(results, { t = translatorFor() } = {}) {
  const failures = results.filter((r) => !r.ok).length;
  const lines = results.map((r) =>
    r.ok
      ? `  ${t('cli.sites.ok', { name: r.name, pages: r.pages, warnings: r.warnings })}`
      : `  ${t('cli.sites.failed', { name: r.name, error: r.error })}`
  );
  return [
    `\n${t('cli.sites.header', { count: results.length })}`,
    ...lines,
    failures ? `\n${t('cli.sites.failures', { count: failures })}` : '',
  ].join('\n');
}

module.exports = { formatReport, summarizeSites, describeWarning, fileUrl };
