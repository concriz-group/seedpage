'use strict';

const { createDriveStore } = require('./drive-store');

/** Writes a self-contained HTML of a real build page, for visual inspection only. */

const { build } = require('./pipeline');
const { cliTranslator } = require('./cli');
const { readEnvironment } = require('./config');
const { placeholderImage } = require('./placeholder-image');

(async () => {
  const { ID, makeDrive } = require('../fixtures/site-fake');
  const { files } = await build({ store: createDriveStore({ drive: makeDrive(), rootFolderId: ID.ROOT }),
    images: { fetchBytes: placeholderImage },
  });

  const wanted = process.argv[2] || '/produtos/racao-premium/index.html';
  const page = files.find((f) => f.path === wanted);
  if (!page) {
    const t = cliTranslator({ env: readEnvironment() });
    throw new Error(t('cli.preview.pageNotFound', { path: wanted }));
  }
  const css = files.find((f) => f.path === '/styles.css').content;

  let html = page.content.replace(
    '<link rel="stylesheet" href="/styles.css">',
    `<style>\n${css}\n</style>`
  );

  // search fetches /search-index.json, which a standalone file cannot serve, so it is inlined
  const searchIndex = files.find((f) => f.path === '/search-index.json');
  if (searchIndex && html.includes('search-index.json')) {
    html = html.replace(
      "var r = await fetch('/search-index.json');\n      index = (await r.json()).docs || [];",
      `index = ${searchIndex.content}.docs || [];`
    );
  }

  for (const f of files.filter((x) => x.binary)) {
    const dataUri = `data:image/webp;base64,${f.content.toString('base64')}`;
    html = html.split(f.path).join(dataUri);
  }

  process.stdout.write(html);
})();
