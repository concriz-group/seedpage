'use strict';

/**
 * The demo site in memory, shaped as Drive returns it (docs/design/core-model.md §3):
 *
 *   conf/     site, policies, templates/home, page, product
 *   content/  pages/index, contato, produtos/index, produtos/racao-premium, _draft
 *             page-settings/produtos/racao-premium
 *             fragments/header, footer, cta-whatsapp; fragment-settings/header
 *             assets/logo.png
 */

const { createFakeDrive } = require('../src/drive-client');
const { driveSite, fileIdFor } = require('../src/drive-site');
const b = require('./docs-builder');

const SITE = 'DEMO';
const id = (key, path) => fileIdFor(SITE, key, path);
const ID = {
  ROOT: id('root'),
  CONTENT: id('content'),
  SETTINGS: id('conf', 'site'),
  POLICIES: id('conf', 'policies'),
  TPL_HOME: id('template', 'home'),
  TPL_PAGE: id('template', 'page'),
  TPL_PRODUCT: id('template', 'product'),
  HOME: id('pages', 'index'),
  CONTATO: id('pages', 'contato'),
  PRODUTOS_INDEX: id('pages', 'produtos/index'),
  RACAO: id('pages', 'produtos/racao-premium'),
  IGNORED: id('pages', '_draft'),
  RACAO_SETTINGS: id('pageSettings', 'produtos/racao-premium'),
  FRAG_HEADER: id('fragments', 'header'),
  FRAG_FOOTER: id('fragments', 'footer'),
  FRAG_CTA: id('fragments', 'cta-whatsapp'),
  HEADER_SETTINGS: id('fragmentSettings', 'header'),
  LOGO: id('asset', 'logo.png'),
};

const link = (fileId) => `https://docs.google.com/document/d/${fileId}/edit`;
const marker = (name) => b.table([[b.cell(name)]]);

const structure = (rows) => [['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants'], ...rows];
const HEADER = ['header', 'fragment', '', '', '', 'header', 'header', ''];
const FOOTER = ['footer', 'fragment', '', '', '', 'footer', 'footer', ''];

b.resetImages();

const SPEC = {
  id: SITE,
  conf: {
    site: {
      site: [
        ['key', 'value'],
        ['name', 'Agrocatanho'],
        ['domain', 'https://www.agrocatanho.com.br'],
        ['default_language', 'pt-BR'],
      ],
      theme: [
        ['token', 'value'],
        ['color-primary', '#1F6F3A'],
      ],
    },
    policies: { policies: [['policy', 'allowed'], ['sidebar', 'cta, text, fragment']] },
    templates: {
      home: { template: [['key', 'value'], ['label', 'Home']], structure: structure([HEADER, ['main', 'container', '', 'yes', '', 'main', '', ''], FOOTER]) },
      page: { template: [['key', 'value'], ['label', 'Page']], structure: structure([HEADER, ['crumbs', 'breadcrumb', '', '', '', '', '', ''], ['main', 'container', '', 'yes', '', 'main', '', ''], FOOTER]) },
      product: {
        template: [['key', 'value'], ['label', 'Product']],
        structure: structure([HEADER, ['body', 'container', '', '', '', 'div', '', ''], ['main', 'container', 'body', 'yes', '', 'main', '', ''], ['aside', 'container', 'body', 'yes', 'sidebar', 'aside', '', ''], FOOTER]),
        layout: [['component_id', 'md'], ['main', '8'], ['aside', '4']],
      },
    },
  },
  content: {
    pages: {
      index: b.doc('index', 'index', [
        marker('main'),
        b.h1('Agrocatanho'),
        b.table([[b.cell('search')], [b.cell('Buscar produtos')]]),
        b.p([b.t('Veja nossos '), b.t('produtos', { link: link(ID.PRODUTOS_INDEX) }), b.t('.')]),
      ]),
      contato: b.doc('contato', 'contato', [
        marker('main'),
        b.h1('Contato'),
        b.p('Rua Exemplo, 100 — Agudos, SP.'),
        b.table([
          [b.cell('accordion'), b.cell('')],
          [b.cell('Vocês entregam em Agudos?'), b.cell(b.p('Sim, entrega no mesmo dia.'))],
        ]),
      ]),
      'produtos/index': b.doc('produtos', 'index', [marker('main'), b.h1('Produtos'), b.table([[b.cell('list-pages')], [b.cell('produtos')]])]),
      'produtos/racao-premium': b.doc('racao', 'racao-premium', [
        marker('main'),
        b.table(
          [
            [b.cell('hero (dark)'), b.cell('')],
            [b.cell(b.p([b.img('https://lh3.googleusercontent.com/hero-racao', 'Cão adulto')])), b.cell('Nutrição completa')],
          ],
          { id: 'kix.hero' }
        ),
        b.h1('Ração Premium 15kg'),
        b.p([b.t('Fale com a gente pelo '), b.t('contato', { link: link(ID.CONTATO) }), b.t('.')]),
        marker('aside'),
        b.table([[b.cell('fragment')], [b.cell(b.p([b.t('cta', { link: link(ID.FRAG_CTA) })]))]]),
      ]),
      _draft: b.doc('draft', '_draft', [b.p('do not publish')]),
    },
    pageSettings: {
      'produtos/racao-premium': {
        properties: [['key', 'value'], ['template', 'product'], ['description', 'Ração super premium para cães adultos.'], ['tags', 'cães, ração']],
        layout: [['component_type', 'component_id', 'lg', 'element_id'], ['hero', 'kix.hero', '', 'destaque']],
      },
    },
    fragments: {
      header: b.doc('header', 'header', [
        b.table([[b.cell('site-logo')]], { id: 'kix.logo' }),
        b.table([[b.cell('nav'), b.cell('')], [b.cell('depth'), b.cell('1')]], { id: 'kix.nav' }),
      ]),
      footer: b.doc('footer', 'footer', [b.p('© Agrocatanho')]),
      'cta-whatsapp': b.doc('cta', 'cta-whatsapp', [
        b.table([
          [b.cell('cta'), b.cell('')],
          [b.cell('Peça pelo WhatsApp'), b.cell(b.p([b.t('Chamar', { link: link(ID.CONTATO) })]))],
        ]),
      ]),
    },
    fragmentSettings: {
      header: { layout: [['component_type', 'component_id', 'md'], ['site-logo', 'kix.logo', '3'], ['nav', 'kix.nav', '9']] },
    },
    assets: { 'logo.png': Buffer.from('png') },
  },
};

const site = driveSite(SPEC);
const { files, docs, sheets, bytes } = site;

/** makeDrive({ changes, docs, sheets, files }) -> the demo site on a fake Drive, with parts replaced. */
function makeDrive(overrides = {}) {
  return createFakeDrive({
    files: overrides.files || files,
    docs: overrides.docs || docs,
    sheets: overrides.sheets || sheets,
    bytes: overrides.bytes || bytes,
    changes: overrides.changes,
  });
}

module.exports = { ID, SPEC, files, docs, sheets, bytes, makeDrive, link, marker, fileIdFor: id };
