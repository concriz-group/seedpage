'use strict';

/**
 * The demo site with a content model (specs/037-content-types): the model `event`, its
 * detail template `event-detail`, a `listing` template that takes events as children, the
 * page `eventos` and four items: two future (2027), one past (2026), one incomplete.
 *
 *   conf/models/event, conf/templates/event-detail, conf/templates/listing
 *   content/pages/eventos (listing), content/items/event/2027/..., event/2026/...
 */

const { createFakeDrive } = require('../src/drive-client');
const { createDriveStore } = require('../src/drive-store');
const { driveSite, fileIdFor } = require('../src/drive-site');
const { build } = require('../src/pipeline');
const fake = require('./site-fake');
const b = require('./docs-builder');

const SITE = fake.SPEC.id;
const id = (key, path) => fileIdFor(SITE, key, path);
const ID = {
  MODEL: id('model', 'event'),
  TPL_DETAIL: id('template', 'event-detail'),
  TPL_LISTING: id('template', 'listing'),
  EVENTS: id('pages', 'eventos'),
  EVENTS_SETTINGS: id('pageSettings', 'eventos'),
  JAZZ: id('items', 'event/2027/jazz-festival'),
  BLUES: id('items', 'event/2027/blues-night'),
  OLD: id('items', 'event/2026/old-gig'),
  DRAFT: id('items', 'event/2027/draft'),
};

const structure = (rows) => [['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants', 'fields'], ...rows];
const HEADER = ['header', 'fragment', '', '', '', 'header', 'header', '', ''];
const FOOTER = ['footer', 'fragment', '', '', '', 'footer', 'footer', '', ''];

const MODEL = {
  model: [['key', 'value'], ['label', 'Event'], ['label:pt-br', 'Evento'], ['template', 'event-detail'], ['date_field', 'start'], ['image_field', 'cover']],
  fields: [
    ['name', 'type', 'label', 'label:pt-br', 'required', 'translated', 'options'],
    ['title', 'text', 'Title', 'Título', 'yes', '', ''],
    ['cover', 'image', 'Cover', 'Capa', '', '', ''],
    ['start', 'datetime', 'Starts', 'Início', 'yes', '', ''],
    ['venue', 'text', 'Venue', 'Local', '', '', ''],
    ['price', 'number', 'Price', 'Preço', '', '', ''],
    ['category', 'option', 'Category', 'Categoria', '', '', 'jazz, blues, rock'],
    ['description', 'richtext', 'Description', 'Descrição', '', '', ''],
    ['tags', 'tags', 'Tags', '', '', '', ''],
  ],
  channels: [['site', 'parent', 'canonical'], ['', 'eventos', '']],
};

const TEMPLATES = {
  'event-detail': {
    template: [['key', 'value'], ['label', 'Event']],
    structure: structure([
      HEADER,
      ['crumbs', 'breadcrumb', '', '', '', '', '', '', ''],
      ['top', 'hero', '', '', '', '', '', '', 'image=cover; text=title,description'],
      ['info', 'facts', '', '', '', '', '', '', 'items=start,venue,price'],
      FOOTER,
    ]),
  },
  listing: {
    template: [['key', 'value'], ['label', 'Listing'], ['allowed_models', 'event']],
    structure: structure([HEADER, ['main', 'container', '', 'yes', '', 'main', '', '', ''], FOOTER]),
  },
};

const row = (key, value) => [b.cell(key), b.cell(value)];
const item = (key, rows) => b.doc(key, key.split('/').pop(), [b.table([row('event', ''), ...rows], { id: `kix.${key.replace(/\W/g, '')}` })]);

const ITEMS = {
  'event/2027/jazz-festival': item('event/2027/jazz-festival', [
    row('title', 'Festival de Jazz'),
    [b.cell('cover'), b.cell(b.p([b.img('https://lh3.googleusercontent.com/palco', 'Palco')]))],
    row('start', '2027-03-14 20:00'),
    row('venue', 'Parque da Cidade'),
    row('price', 'barato'),
    row('category', 'jazz'),
    [b.cell('description'), b.cell(b.p('Três noites com bandas da região.'))],
    row('tags', 'música, gratuito'),
  ]),
  'event/2027/blues-night': item('event/2027/blues-night', [row('title', 'Noite do Blues'), row('start', '2027-01-20 21:00'), row('category', 'blues'), row('price', '25')]),
  'event/2026/old-gig': item('event/2026/old-gig', [row('title', 'Show Antigo'), row('start', '2026-02-01 19:00'), row('category', 'rock')]),
  'event/2027/draft': item('event/2027/draft', [row('title', ''), row('start', '2027-05-01')]),
};

const SPEC = {
  ...fake.SPEC,
  conf: { ...fake.SPEC.conf, templates: { ...fake.SPEC.conf.templates, ...TEMPLATES }, models: { event: MODEL } },
  content: {
    ...fake.SPEC.content,
    pages: {
      ...fake.SPEC.content.pages,
      eventos: b.doc('eventos', 'eventos', [fake.marker('main'), b.h1('Eventos'), b.p('Nossa agenda.')]),
    },
    pageSettings: { ...fake.SPEC.content.pageSettings, eventos: { properties: [['key', 'value'], ['template', 'listing']] } },
    items: ITEMS,
  },
};

const site = driveSite(SPEC);

/** The site's files with one entry's modifiedTime changed, as Drive reports an edit. */
function touched(fileId, time = '2026-11-24T10:00:00.000Z') {
  const files = JSON.parse(JSON.stringify(site.files));
  for (const list of Object.values(files)) for (const f of list) if (f.id === fileId) f.modifiedTime = time;
  return files;
}

/** buildItems({ docs, sheets, files, ...buildOptions }) -> the build of the demo with events, parts replaced */
function buildItems({ docs, sheets, files, ...options } = {}) {
  const drive = createFakeDrive({ files: files || site.files, docs: { ...site.docs, ...docs }, sheets: { ...site.sheets, ...sheets }, bytes: site.bytes });
  return build({ store: createDriveStore({ drive, rootFolderId: site.rootId }), images: { enabled: false }, now: new Date('2026-11-23T12:00:00Z'), ...options });
}

module.exports = { ID, SPEC, MODEL, TEMPLATES, ITEMS, site, item, row, touched, buildItems };
