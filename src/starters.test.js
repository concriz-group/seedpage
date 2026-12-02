'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { loadStarter, listStarters } = require('./starter-files');
const { starterSite, fill, customize } = require('./starter-site');
const { chooseLanguages, starterLanguages } = require('./starter-languages');
const { gallerySite } = require('./starter-gallery');
const { placeholderPhoto, starterImages } = require('./placeholder-image');
const { createFakeDrive } = require('./drive-client');
const { build } = require('./pipeline');

const imagesOf = (pkg) => starterImages(pkg, { width: 320, height: 200 });

test('fill: {site.name} in every string, other text untouched', () => {
  assert.deepStrictEqual(fill({ a: ['{site.name} x', { b: '{site.other}' }], n: 3 }, { 'site.name': 'Bistro' }), { a: ['Bistro x', { b: '{site.other}' }], n: 3 });
});

const PKG = {
  manifest: { name: 'mini', title: 'Starter' },
  conf: { site: { site: [['key', 'value'], ['name', '{site.name}'], ['logo', 'old.png']], theme: [['token', 'value'], ['color-primary', '#000000']] }, templates: {} },
  pages: [{ path: 'index', model: { title: '{site.name}' } }],
  fragments: [],
  pageSettings: {},
  fragmentSettings: {},
  data: {},
};

test('customize: the name everywhere, the color combination in the theme tab, the logo by asset name, the domain', () => {
  const out = customize(PKG, { name: 'Bistro', tokens: { 'color-primary': '#123456' }, logo: 'logo.png' }, 'https://bistro.example');
  assert.deepStrictEqual(out.conf.site.site, [['key', 'value'], ['name', 'Bistro'], ['logo', 'logo.png'], ['domain', 'https://bistro.example']]);
  assert.deepStrictEqual(out.conf.site.theme, [['token', 'value'], ['color-primary', '#123456']]);
  assert.strictEqual(out.pages[0].model.title, 'Bistro');
  const plain = customize({ ...PKG, conf: { site: { site: [['key', 'value']] }, templates: {} } }, { tokens: { 'color-dark': '#abcdef', 'color-accent': '#fedcba' } });
  assert.deepStrictEqual(plain.conf.site, { site: [['key', 'value']], theme: [['token', 'value'], ['color-dark', '#abcdef'], ['color-accent', '#fedcba']] }, 'a missing theme tab is added');
  assert.strictEqual(customize(PKG, {}).conf.site.site[1][1], 'Starter', 'the starter title by default');
  assert.throws(() => customize(PKG, { tokens: { 'color-primary': 'red; x' } }), /color/);
  assert.throws(() => customize(PKG, { tokens: { radius: '#123456' } }), /color/);
});

for (const name of listStarters()) {
  test(`starter ${name}: builds with no warnings, every page and collection published`, async () => {
    const pkg = loadStarter(name);
    const logo = await placeholderPhoto({ width: 64, height: 64 });
    const site = starterSite(pkg, { images: { ...(await imagesOf(pkg)), 'logo.jpg': logo }, values: { name: 'My Place', tokens: { 'color-dark': '#123456', 'color-accent': '#654321' }, logo: 'logo.jpg' } });
    const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }) });
    assert.deepStrictEqual(report.warnings, []);
    assert.ok(files.some((f) => f.path.endsWith('.css') && f.content.includes('#123456') && f.content.includes('#654321')), 'the chosen colors');
    assert.ok(files.some((f) => f.path.endsWith('.css') && f.content.includes('.site-logo img { display: block; max-height: 3rem')), 'a logo of any size fits the header');
    const home = files.find((f) => f.path === '/en/index.html').content;
    assert.match(home, /site-logo[^>]*>[\s\S]*?<img/, 'the chosen logo');
    // its pages, and a page for each of its content items
    assert.strictEqual(report.pages.length, pkg.pages.length + pkg.items.length);
    assert.match(home, /My Place/, 'the chosen name replaces {site.name}');
    assert.doesNotMatch(files.filter((f) => f.path.endsWith('.html')).map((f) => f.content).join(''), /\{site\.name\}/);
    for (const collection of Object.keys(pkg.data)) assert.ok(files.some((f) => f.path === `/data/${collection}.json`), collection);
  });
}

for (const name of listStarters()) {
  test(`starter ${name}: in each of its languages, alone or with the others, with no warnings`, async () => {
    const pkg = loadStarter(name);
    const tags = starterLanguages(pkg).map((l) => l.tag);
    assert.deepStrictEqual(tags, ['en', 'pt-BR']);
    for (const main of tags) {
      for (const others of [[], tags.filter((t) => t !== main)]) {
        const chosen = chooseLanguages(pkg, { main, others });
        const site = starterSite(chosen, { images: await imagesOf(chosen) });
        const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
        assert.deepStrictEqual(report.warnings, [], `${main} + ${others}`);
        const home = files.find((f) => f.path === (others.length ? `/${main.toLowerCase()}/index.html` : '/index.html')).content;
        assert.match(home, new RegExp(`<html lang="${main}"[ >]`));
        assert.strictEqual(files.some((f) => f.content?.includes?.('language-switcher__item')), others.length > 0, 'the switcher shows only with several languages');
      }
    }
  });
}

test('starters: the barbershop, the blog, the small business, the QR menu, the non-profit, the portfolio, the software product, the restaurant, the shop and the wellness studio ship', () => {
  assert.deepStrictEqual(listStarters(), ['barber', 'blog', 'business', 'menu', 'ngo', 'portfolio', 'product', 'restaurant', 'shop', 'wellness']);
});

test('starters: each says what kind of site it is, in every language it is written in, for the wizard to show before its made-up name', () => {
  listStarters().forEach((name) => {
    const pkg = loadStarter(name);
    assert.ok(pkg.manifest.kind && pkg.manifest.kind !== pkg.manifest.title, `${name}: kind`);
    starterLanguages(pkg).forEach(({ tag }) => assert.ok(chooseLanguages(pkg, { main: tag }).manifest.kind, `${name}: kind in ${tag}`));
    Object.entries(pkg.manifest.i18n || {}).forEach(([tag, text]) => assert.ok(text.kind, `${name}: kind in ${tag}`));
  });
});

test('starterSite: pages in folders, links between pages and fragments, a domain for the gallery', () => {
  const pkg = {
    ...PKG,
    pages: [
      { path: 'index', model: { title: 'Home', content: [{ p: [{ link: 'Post', page: 'notes/one' }, ' and ', { link: 'Footer', fragment: 'footer' }] }] } },
      { path: 'notes/one', model: { title: 'One', content: [{ p: 'x' }] } },
    ],
    fragments: [{ path: 'footer', model: { title: 'footer', content: [] } }],
  };
  const site = starterSite(pkg, { domain: 'https://gallery.example/mini' });
  assert.deepStrictEqual(site.files.STARTER_mini_pages_dir_notes.map((f) => f.name), ['one']);
  const links = JSON.stringify(site.docs.STARTER_mini_pages_index);
  assert.match(links, /STARTER_mini_pages_notes_one/);
  assert.match(links, /STARTER_mini_fragments_footer/);
  assert.deepStrictEqual(site.sheets.STARTER_mini_conf_site.site.filter(([k]) => k === 'domain'), [['domain', 'https://gallery.example/mini']]);
});

test('chooseLanguages: one language without folders, several each in its folder, links following', () => {
  const pkg = loadStarter('blog');
  const english = chooseLanguages(pkg, { main: 'en' });
  assert.ok(english.pages.every((p) => !p.path.startsWith('en/') && !p.path.startsWith('pt-br/')));
  assert.ok(JSON.stringify(english.fragments).includes('"page":"posts/index"'));
  const both = chooseLanguages(pkg, { main: 'pt-BR', others: ['en'] });
  assert.ok(both.pages.some((p) => p.path === 'pt-br/index') && both.pages.some((p) => p.path === 'en/index'));
  assert.deepStrictEqual(both.conf.site.site.slice(-2), [['default_language', 'pt-BR'], ['other_languages', 'en']]);
  const spanish = chooseLanguages(pkg, { main: 'es' });
  assert.deepStrictEqual(spanish.conf.site.site.slice(-1), [['default_language', 'es']], 'a language the starter lacks takes its main language\'s content');
  assert.throws(() => chooseLanguages(pkg, { main: '??' }), /not a language/);
  // another language the starter lacks: a copy of the main language's pages, in its folder, to translate
  const three = chooseLanguages(pkg, { main: 'en', others: ['pt-BR', 'es'] });
  assert.deepStrictEqual(three.conf.site.site.slice(-1), [['other_languages', 'pt-BR, es']]);
  const enPaths = three.pages.filter((p) => p.path.startsWith('en/')).map((p) => p.path.slice(3)).sort();
  assert.deepStrictEqual(three.pages.filter((p) => p.path.startsWith('es/')).map((p) => p.path.slice(3)).sort(), enPaths);
  assert.ok(three.fragments.some((f) => f.path.startsWith('es/')));
  assert.ok(JSON.stringify(three.fragments.filter((f) => f.path.startsWith('es/'))).includes('"page":"es/posts/index"'), 'its links stay in its folder');
});

test('gallerySite: a home page with a card per starter, leading to its folder', async () => {
  const cover = await placeholderPhoto({ width: 320, height: 200 });
  const site = gallerySite([{ name: 'blog', title: 'Field Notes', description: 'A blog', cover }]);
  const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }) });
  assert.deepStrictEqual(report.warnings, []);
  assert.match(files.find((f) => f.path === '/index.html').content, /href="blog\/"/);
  // at its public address: the gallery's own files under that address's folder
  const online = gallerySite([{ name: 'blog', title: 'Field Notes', description: 'A blog', cover }], { domain: 'https://concriz-group.github.io/seedpage' });
  const built = await build({ store: createDriveStore({ drive: createFakeDrive(online), rootFolderId: online.rootId }) });
  assert.match(built.files.find((f) => f.path === '/index.html').content, /<link rel="canonical" href="https:\/\/concriz-group\.github\.io\/seedpage\/">/);
  // each card to the starter's own repository's demo
  const linked = gallerySite([{ name: 'blog', title: 'Field Notes', description: 'A blog', cover }], { hrefOf: (name) => `https://x.github.io/seedpage-starter-${name}/` });
  const out = await build({ store: createDriveStore({ drive: createFakeDrive(linked), rootFolderId: linked.rootId }) });
  assert.match(out.files.find((f) => f.path === '/index.html').content, /href="https:\/\/x\.github\.io\/seedpage-starter-blog\/"/);
});

test('starterImages: a photo the package ships is used, cropped to the size asked; the others are placeholders', async () => {
  const sharp = require('sharp');
  const photo = await placeholderPhoto({ color: '#123456', width: 900, height: 600 });
  const pkg = { manifest: { images: { 'a.jpg': { credit: 'x' }, 'b.jpg': { color: '#654321', label: 'B' } } }, photos: { 'a.jpg': photo } };
  const full = await starterImages(pkg);
  assert.strictEqual(full['a.jpg'], photo, 'as it is');
  const small = await starterImages(pkg, { width: 320, height: 200 });
  assert.deepStrictEqual([(await sharp(small['a.jpg']).metadata()).width, (await sharp(small['b.jpg']).metadata()).width], [320, 320]);
});

test('chooseLanguages: links in a collection to pages of the site follow the languages chosen', () => {
  const pkg = {
    ...PKG,
    conf: { site: { site: [['key', 'value'], ['default_language', 'en'], ['other_languages', 'pt-BR']] }, templates: {} },
    pages: [{ path: 'en/index', model: {} }, { path: 'pt-br/index', model: {} }, { path: 'pt-br/help', model: {} }],
    data: { 'pt-br/products': [{ Name: 'Mug', Link: '/pt-br/help/', Other: '/pt-br/help/#pay', Image: 'mug.jpg', Pay: 'https://pay.example/x' }] },
  };
  const one = chooseLanguages(pkg, { main: 'pt-BR' });
  assert.deepStrictEqual(one.data.products[0], { Name: 'Mug', Link: '/help/', Other: '/help/#pay', Image: 'mug.jpg', Pay: 'https://pay.example/x' });
  const both = chooseLanguages(pkg, { main: 'pt-BR', others: ['en'] });
  assert.strictEqual(both.data['pt-br/products'][0].Link, '/pt-br/help/');
});
