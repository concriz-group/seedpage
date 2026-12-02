'use strict';

/**
 * The demo site as it was before the core model (tag v0-full): site.config,
 * template Docs, layout Sheets and metadata tables, to test the migration.
 *
 * /my-site/            (flat layout; `nestedFiles`, the default drive, puts them in conf/ and content/)
 *   site.config
 *   /layouts/two-column
 *   /templates/product
 *   /fragments/cta-whatsapp, nav
 *   /assets/logo.png
 *   /pages/index, contato, /produtos/index, /produtos/racao-premium, _draft
 */

const { MIME, createFakeDrive } = require('../src/drive-client');
const b = require('./docs-builder');

const ID = {
  ROOT: 'ROOT_xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  CONF: 'F_CONF_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  CONTENT: 'F_CONTENT_xxxxxxxxxxxxxxxxxxxxxxx',
  CONFIG: 'CFG_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  LAYOUTS: 'F_LAYOUTS_xxxxxxxxxxxxxxxxxxxxxxx',
  LAYOUT_2COL: 'L_2COL_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  TEMPLATES: 'F_TEMPLATES_xxxxxxxxxxxxxxxxxxxxx',
  TPL_PAGE: 'T_PAGE_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  TPL_PRODUCT: 'T_PRODUCT_xxxxxxxxxxxxxxxxxxxxxxx',
  FRAGMENTS: 'F_FRAGMENTS_xxxxxxxxxxxxxxxxxxxxx',
  FRAG_CTA: 'FR_CTA_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  FRAG_NAV: 'FR_NAV_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  FRAG_FOOTER: 'FR_FOOTER_xxxxxxxxxxxxxxxxxxxxxxx',
  ASSETS: 'F_ASSETS_xxxxxxxxxxxxxxxxxxxxxxxx',
  LOGO: 'A_LOGO_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  PAGES: 'F_PAGES_xxxxxxxxxxxxxxxxxxxxxxxxx',
  HOME: 'P_HOME_xxxxxxxxxxxxxxxxxxxxxxxxxx',
  CONTATO: 'P_CONTATO_xxxxxxxxxxxxxxxxxxxxxxx',
  PRODUTOS: 'F_PRODUTOS_xxxxxxxxxxxxxxxxxxxxxx',
  PRODUTOS_INDEX: 'P_PRODUTOS_INDEX_xxxxxxxxxxxxxxxx',
  RACAO: 'P_RACAO_xxxxxxxxxxxxxxxxxxxxxxxxx',
  DRAFTS: 'F_DRAFTS_xxxxxxxxxxxxxxxxxxxxxxxx',
  DRAFT_NEW: 'P_DRAFT_xxxxxxxxxxxxxxxxxxxxxxxx',
  IGNORED: 'P_IGNORED_xxxxxxxxxxxxxxxxxxxxxxx',
};

const folder = (id, name) => ({ id, name, mimeType: MIME.FOLDER });
const docFile = (id, name) => ({ id, name, mimeType: MIME.DOC });
const sheetFile = (id, name) => ({ id, name, mimeType: MIME.SHEET });

const files = {
  [ID.ROOT]: [
    sheetFile(ID.CONFIG, 'site.config'),
    folder(ID.LAYOUTS, 'layouts'),
    folder(ID.TEMPLATES, 'templates'),
    folder(ID.FRAGMENTS, 'fragments'),
    folder(ID.ASSETS, 'assets'),
    folder(ID.PAGES, 'pages'),
    folder(ID.DRAFTS, 'drafts'),
  ],
  [ID.DRAFTS]: [docFile(ID.DRAFT_NEW, 'promocao-setembro')],
  [ID.LAYOUTS]: [sheetFile(ID.LAYOUT_2COL, 'two-column')],
  [ID.TEMPLATES]: [docFile(ID.TPL_PAGE, 'page'), docFile(ID.TPL_PRODUCT, 'product')],
  [ID.FRAGMENTS]: [docFile(ID.FRAG_CTA, 'cta-whatsapp'), docFile(ID.FRAG_NAV, 'nav'), docFile(ID.FRAG_FOOTER, 'footer')],
  [ID.ASSETS]: [{ id: ID.LOGO, name: 'logo.png', mimeType: 'image/png', md5Checksum: 'md5-logo' }],
  [ID.PAGES]: [
    docFile(ID.HOME, 'index'),
    docFile(ID.CONTATO, 'contato'),
    docFile(ID.IGNORED, '_draft'),
    folder(ID.PRODUTOS, 'produtos'),
  ],
  [ID.PRODUTOS]: [
    docFile(ID.PRODUTOS_INDEX, 'index'),
    docFile(ID.RACAO, 'Ração Premium'),
  ],
};

const [configSheet, layoutsFolder, templatesFolder, fragmentsFolder, assetsFolder, pagesFolder, draftsFolder] = files[ID.ROOT];

const nestedFiles = {
  ...files,
  [ID.ROOT]: [folder(ID.CONF, 'conf'), folder(ID.CONTENT, 'content')],
  [ID.CONF]: [configSheet, layoutsFolder, templatesFolder],
  [ID.CONTENT]: [fragmentsFolder, assetsFolder, pagesFolder, draftsFolder],
};

const link = (id) => `https://docs.google.com/document/d/${id}/edit`;

b.resetImages();

const docs = {
  [ID.DRAFT_NEW]: b.doc(ID.DRAFT_NEW, 'promocao-setembro', [
    b.h1('Promoção de setembro'),
    b.p('Ainda não publicado.'),
    b.kvTable('metadata', [['title', 'Promoção de setembro']]),
  ]),

  [ID.HOME]: b.doc(ID.HOME, 'index', [
    b.h1('Agrocatanho'),
    b.table([[b.cell('search')], [b.cell('Buscar produtos')]]),
    b.p([b.t('Veja nossos '), b.t('produtos', { link: link(ID.PRODUTOS_INDEX) }), b.t('.')]),
    b.kvTable('metadata', [['title', 'Agrocatanho'], ['template', 'page']]),
  ]),

  [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [
    b.h1('Contato'),
    b.p('Rua Exemplo, 100 — Agudos, SP.'),
    b.table([
      [b.cell('accordion'), b.cell('')],
      [b.cell('Vocês entregam em Agudos?'), b.cell(b.p('Sim, entrega no mesmo dia.'))],
      [b.cell('Qual o prazo fora da cidade?'), b.cell(b.p('De dois a quatro dias úteis.'))],
    ]),
    b.table([
      [b.cell('table (striped)'), b.cell(''), b.cell('')],
      [b.cell('Produto'), b.cell('Peso'), b.cell('Preço')],
      [b.cell('Ração Premium'), b.cell('15kg'), b.cell('R$ 189,00')],
      [b.cell('Ração Filhotes'), b.cell('10,1kg'), b.cell('R$ 156,00')],
    ]),
    b.table([
      [b.cell('video'), b.cell('')],
      [
        b.cell(b.p([b.t('assista', { link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })])),
        b.cell('Como escolher a ração'),
      ],
    ]),
    b.kvTable('metadata', [['title', 'Contato']]),
  ]),

  [ID.PRODUTOS_INDEX]: b.doc(ID.PRODUTOS_INDEX, 'index', [
    b.h1('Produtos'),
    b.table([[b.cell('list-pages')], [b.cell('produtos')]]),
    b.kvTable('metadata', [['title', 'Produtos']]),
  ]),

  [ID.RACAO]: b.doc(ID.RACAO, 'racao-premium', [
    b.table([
      [b.cell('hero (dark)'), b.cell('')],
      [
        b.cell(b.p([b.img('https://lh3.googleusercontent.com/hero-racao', 'Cão adulto')])),
        b.cell('Nutrição completa'),
      ],
    ]),
    b.hr(),
    b.h1('Ração Premium 15kg'),
    b.p([b.t('Fale com a gente pelo '), b.t('contato', { link: link(ID.CONTATO) }), b.t('.')]),
    b.table([[b.cell('fragment')], [b.cell(b.p([b.t('cta', { link: link(ID.FRAG_CTA) })]))]]),
    b.kvTable('metadata', [
      ['title', 'Ração Premium 15kg'],
      ['description', 'Ração super premium para cães adultos.'],
      ['template', 'product'],
    ]),
  ]),

  [ID.IGNORED]: b.doc(ID.IGNORED, '_draft', [b.p('do not publish')]),

  // template: metadata points to the layout and brings an inherited CTA in main
  [ID.TPL_PRODUCT]: b.doc(ID.TPL_PRODUCT, 'product', [
    b.kvTable('template-metadata', [['layout', 'two-column']]),
    b.kvTable('metadata', [['template', 'product']]),
  ]),

  [ID.TPL_PAGE]: b.doc(ID.TPL_PAGE, 'page', [
    b.kvTable('template-metadata', [['layout', 'single-column']]),
    b.kvTable('metadata', [['template', 'page']]),
  ]),

  // a fragment referencing another fragment (depth 2)
  [ID.FRAG_CTA]: b.doc(ID.FRAG_CTA, 'cta-whatsapp', [
    b.table([
      [b.cell('cta (verde)'), b.cell('')],
      [b.cell('Peça pelo WhatsApp'), b.cell(b.p([b.t('Chamar', { link: link(ID.CONTATO) })]))],
    ]),
  ]),

  [ID.FRAG_NAV]: b.doc(ID.FRAG_NAV, 'nav', [
    b.table([
      [b.cell('nav')],
      [b.cell(
        b.li([b.t('Início', { link: link(ID.HOME) })]),
        b.li([b.t('Produtos', { link: link(ID.PRODUTOS_INDEX) })]),
        b.li([b.t('Ração Premium', { link: link(ID.RACAO) })], { level: 1 }),
        b.li([b.t('Contato', { link: link(ID.CONTATO) })])
      )],
    ]),
  ]),

  [ID.FRAG_FOOTER]: b.doc(ID.FRAG_FOOTER, 'footer', [
    b.table([[b.cell('nav (footer)')], [b.cell(b.li([b.t('Contato', { link: link(ID.CONTATO) })]))]]),
    b.p('© Agrocatanho'),
  ]),
};

const sheets = {
  [ID.CONFIG]: {
    site: [
      ['key', 'value'],
      ['name', 'Agrocatanho'],
      ['domain', 'https://www.agrocatanho.com.br'],
      ['language', 'pt-BR'],
      ['default_template', 'page'],
      ['header', 'nav'],
      ['footer', 'footer'],
      ['logo', 'logo'],
    ],
    theme: [
      ['key', 'value'],
      ['color-primary', '#1F6F3A'],
      ['font-body', 'Inter'],
    ],
    redirects: [['de', 'para'], ['/racao', '/produtos/racao-premium/']],
  },
  [ID.LAYOUT_2COL]: {
    layout: [
      ['region', 'order', 'width', 'tag', 'required'],
      ['hero', '2', 'full', 'section', 'no'],
      ['main', '3', '8/12', 'main', 'yes'],
      ['sidebar', '4', '4/12', 'aside', 'no'],
    ],
  },
};

function makeDrive(overrides = {}) {
  return createFakeDrive({
    files: overrides.files || (overrides.layout === 'flat' ? files : nestedFiles),
    docs: overrides.docs || docs,
    sheets: overrides.sheets || sheets,
    changes: overrides.changes,
  });
}

module.exports = { ID, files, nestedFiles, docs, sheets, makeDrive, link };
