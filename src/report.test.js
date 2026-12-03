'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { formatReport } = require('./report');

const report = (overrides = {}) => ({ full: true, pages: [{ path: '/' }], skipped: 2, warnings: [], ...overrides });

test('report: summary line and no warnings', () => {
  const out = formatReport(report());
  assert.match(out, /Full build: 1 page generated, 2 unchanged\./);
  assert.match(out, /No warnings\./);
  assert.doesNotMatch(out, /Headers and footers/);
  assert.match(formatReport(report({ pieces: 4 })), /Headers and footers: 4 rendered, shared by the pages that show them\./);
});

test('report: each warning names the page, code, extra fields and the Doc to fix', () => {
  const out = formatReport(
    report({
      full: false,
      removed: ['/old/'],
      warnings: [
        { page: '/contato/', fileId: 'DOC1', code: 'missing_fragment', fragment: 'footer', message: 'gone' },
        { scope: 'site', code: 'missing_site_settings' },
      ],
    })
  );
  assert.match(out, /Incremental build/);
  assert.match(out, /Removed from Drive: \/old\//);
  assert.match(out, /2 warnings:/);
  assert.match(out, / {2}\/contato\/ {2}The fragment footer does not exist in this page's language\. {2}\[missing_fragment\] {2}message="gone"/);
  assert.match(out, /fix in: https:\/\/docs\.google\.com\/document\/d\/DOC1\/edit/);
  assert.match(out, / {2}\[site\] {2}The site has no conf\/site Sheet; every setting uses its default\. {2}\[missing_site_settings\]/);
});

const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');
const { describeWarning, summarizeSites } = require('./report');

const pt = createTranslator({ catalogs: CATALOGS, locale: 'pt-BR' });
const en = createTranslator({ catalogs: CATALOGS, locale: 'en' });

test('report: text follows the editor language, with plurals', () => {
  const one = formatReport(report({ pages: [{ path: '/' }], skipped: 0 }), { t: pt });
  assert.match(one, /Build completo: 1 página gerada, 0 sem alteração\./);
  assert.match(one, /Nenhum aviso\./);
  const many = formatReport(report({ pages: [{}, {}, {}], skipped: 1 }), { t: en });
  assert.match(many, /Full build: 3 pages generated, 1 unchanged\./);
});

test('report: the editor language defaults to the one the build recorded', () => {
  const out = formatReport(report({ editorLocale: 'pt-BR' }));
  assert.match(out, /Build completo/);
});

test('describeWarning: localized text, stable code, unused fields kept', () => {
  const w = { code: 'missing_fragment', fragment: 'footer', message: 'gone' };
  assert.strictEqual(describeWarning(w, pt), 'O fragmento footer não existe no idioma desta página.  [missing_fragment]  message="gone"');
  assert.strictEqual(describeWarning(w, en), 'The fragment footer does not exist in this page\'s language.  [missing_fragment]  message="gone"');
});

test('describeWarning: list fields are joined', () => {
  const w = { code: 'duplicate_url', path: '/a/', files: ['X', 'Y'] };
  assert.strictEqual(describeWarning(w, en), 'Two Docs map to /a/: X, Y  [duplicate_url]');
});

test('describeWarning: an unknown code prints the code and every field', () => {
  assert.strictEqual(describeWarning({ code: 'brand_new', page: '/p/', a: 1 }, en), 'brand_new  a=1');
});

test('summarizeSites: localized lines and failure count', () => {
  const results = [
    { name: 'a', ok: true, pages: 2, warnings: 1 },
    { name: 'b', ok: false, error: 'boom' },
  ];
  const out = summarizeSites(results, { t: pt });
  assert.match(out, /2 sites:/);
  assert.match(out, /a: páginas 2, avisos 1/);
  assert.match(out, /b: FALHOU, boom/);
  assert.match(out, /1 falhou\./);
  assert.match(summarizeSites(results), /b: FAILED, boom/);
});

test('formatReport: links Sheets to the spreadsheet editor and Docs to the document editor', () => {
  const report = {
    full: true,
    pages: [],
    skipped: 0,
    editorLocale: 'en',
    warnings: [
      { scope: 'site', code: 'missing_language', fileId: 'SHEET1', fileType: 'sheet' },
      { page: '/a/', code: 'missing_language', fileId: 'DOC1' },
    ],
  };
  const text = formatReport(report);
  assert.match(text, /https:\/\/docs\.google\.com\/spreadsheets\/d\/SHEET1\/edit/);
  assert.match(text, /https:\/\/docs\.google\.com\/document\/d\/DOC1\/edit/);
  assert.doesNotMatch(text, /fileType/);
});

test('fileUrl: Docs and Sheets open in their editor, plain Drive files in the Drive viewer', () => {
  const { fileUrl } = require('./report');
  assert.strictEqual(fileUrl('D1'), 'https://docs.google.com/document/d/D1/edit');
  assert.strictEqual(fileUrl('S1', 'sheet'), 'https://docs.google.com/spreadsheets/d/S1/edit');
  assert.strictEqual(fileUrl('F1', 'file'), 'https://drive.google.com/file/d/F1/view');
});
