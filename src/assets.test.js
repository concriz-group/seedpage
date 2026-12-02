'use strict';

const test = require('node:test');
const assert = require('node:assert');
const sharp = require('sharp');

const { createAssetPipeline, hashBytes } = require('./assets');

async function png(width, height, color = { r: 30, g: 110, b: 60 }) {
  return sharp({
    create: { width, height, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

function imageCell(src, alt = 'foto') {
  return { kind: 'image', src, sourceUri: src, alt };
}

function treeWith(cells) {
  return {
    regions: [{ name: 'main', blocks: [{ type: 'cards', variants: [], rows: [cells] }] }],
    warnings: [],
  };
}

test('builds variants and srcset from the contentUri', async () => {
  const big = await png(2000, 1000);
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => big });

  const out = await ap.resolveImages(treeWith([imageCell('https://lh3.googleusercontent.com/x')]));
  const cell = out.regions[0].blocks[0].rows[0][0];

  assert.match(cell.src, /^\/assets\/img\/[0-9a-f]{12}-1600\.webp$/);
  assert.strictEqual(cell.srcset.split(',').length, 3);
  assert.match(cell.srcset, /400w/);
  assert.strictEqual(cell.width, 2000);
  assert.strictEqual(cell.height, 1000);
  assert.strictEqual(ap.files().length, 3);
});

test('no Google URL survives in the result', async () => {
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => png(1200, 600) });
  const out = await ap.resolveImages(treeWith([imageCell('https://lh3.googleusercontent.com/y')]));
  const cell = out.regions[0].blocks[0].rows[0][0];

  assert.ok(!cell.src.includes('googleusercontent'));
  assert.ok(!cell.srcset.includes('googleusercontent'));
  assert.strictEqual(cell.original, 'https://lh3.googleusercontent.com/y');
});

test('never upscales: a small image yields a single variant', async () => {
  const small = await png(300, 200);
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => small });

  const out = await ap.resolveImages(treeWith([imageCell('https://x/small')]));
  const cell = out.regions[0].blocks[0].rows[0][0];

  assert.strictEqual(ap.files().length, 1);
  assert.match(cell.srcset, /300w$/);
});

test('the same image on several pages becomes one file', async () => {
  const bytes = await png(1000, 500);
  let downloads = 0;
  const ap = createAssetPipeline({
    sharp,
    fetchBytes: async () => {
      downloads += 1;
      return bytes;
    },
  });

  await ap.resolveImages(treeWith([imageCell('https://x/a')]));
  await ap.resolveImages(treeWith([imageCell('https://x/a')]));

  assert.strictEqual(downloads, 1, 'a repeated source must not be downloaded twice');
  assert.strictEqual(ap.stats().files, 3); // 400, 800 and the original 1000
});

test('different URLs with identical bytes share the files', async () => {
  const bytes = await png(900, 450);
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => bytes });

  await ap.resolveImages(treeWith([imageCell('https://x/um')]));
  await ap.resolveImages(treeWith([imageCell('https://x/dois')]));

  // two downloads, but the same content hash: nothing duplicated on disk
  assert.strictEqual(ap.stats().sources, 2);
  assert.strictEqual(ap.stats().files, 3);
});

test('file name is stable across builds', async () => {
  const bytes = await png(800, 400);
  const run = async () => {
    const ap = createAssetPipeline({ sharp, fetchBytes: async () => bytes });
    const out = await ap.resolveImages(treeWith([imageCell('https://x/z')]));
    return out.regions[0].blocks[0].rows[0][0].src;
  };
  assert.strictEqual(await run(), await run());
});

test('a failed download warns and keeps the page up', async () => {
  const ap = createAssetPipeline({
    sharp,
    fetchBytes: async () => {
      throw new Error('HTTP 403');
    },
  });

  const out = await ap.resolveImages(treeWith([imageCell('https://x/expirou')]));
  const cell = out.regions[0].blocks[0].rows[0][0];

  assert.strictEqual(cell.kind, 'image');
  assert.strictEqual(ap.warnings()[0].code, 'image_download_failed');
});

test('a non-image file warns instead of throwing', async () => {
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => Buffer.from('not an image') });
  await ap.resolveImages(treeWith([imageCell('https://x/lixo')]));
  assert.strictEqual(ap.warnings()[0].code, 'invalid_image');
});

test('images inside fragments are processed too', async () => {
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => png(1000, 500) });
  const tree = {
    regions: [
      {
        name: 'main',
        blocks: [
          {
            type: 'fragment',
            ref: 'X',
            resolved: {
              blocks: [{ type: 'cards', rows: [[imageCell('https://lh3.googleusercontent.com/f')]] }],
            },
          },
        ],
      },
    ],
    warnings: [],
  };

  const out = await ap.resolveImages(tree);
  const cell = out.regions[0].blocks[0].resolved.blocks[0].rows[0][0];
  assert.match(cell.src, /^\/assets\/img\//);
});

test('hash changes when the content changes', async () => {
  const a = hashBytes(await png(100, 100, { r: 0, g: 0, b: 0 }));
  const bHash = hashBytes(await png(100, 100, { r: 255, g: 255, b: 255 }));
  assert.notStrictEqual(a, bHash);
});

test('createFetchBytes: a Drive asset linked as "open?id=" is read through Drive', async () => {
  const { createFetchBytes } = require('./assets');
  const calls = [];
  const fetchBytes = createFetchBytes({
    drive: { getFileBytes: async (id) => { calls.push(id); return Buffer.from('img'); } },
    httpGet: async () => { throw new Error('must not fetch over HTTP'); },
    byId: { '1alPG4OSA47KZpEf5hyGMPNECLexkRj9H': { kind: 'asset' } },
  });
  await fetchBytes('https://drive.google.com/open?id=1alPG4OSA47KZpEf5hyGMPNECLexkRj9H');
  assert.deepStrictEqual(calls, ['1alPG4OSA47KZpEf5hyGMPNECLexkRj9H']);
});

test('createFetchBytes: a Doc\'s image goes through the drive when it can fetch Doc images (the person\'s sign-in), else over HTTP', async () => {
  const { createFetchBytes } = require('./assets');
  const got = [];
  const httpGet = async (url) => (got.push(['http', url]), Buffer.from('h'));
  const viaDrive = createFetchBytes({ drive: { getImageBytes: async (url) => (got.push(['drive', url]), Buffer.from('d')) }, httpGet });
  await viaDrive('https://docs.google.com/docs-images-rt/A=s2048');
  await viaDrive('https://lh3.googleusercontent.com/B');
  await viaDrive('https://example.com/c.png');
  await createFetchBytes({ drive: {}, httpGet })('https://docs.google.com/docs-images-rt/D');
  assert.deepStrictEqual(got, [['drive', 'https://docs.google.com/docs-images-rt/A=s2048'], ['drive', 'https://lh3.googleusercontent.com/B'], ['http', 'https://example.com/c.png'], ['http', 'https://docs.google.com/docs-images-rt/D']]);
});

test('photos marked as rotated (EXIF orientation, as phones save them) are published upright', async () => {
  const sideways = await sharp({ create: { width: 1200, height: 600, channels: 3, background: { r: 1, g: 2, b: 3 } } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => sideways });
  const out = await ap.resolveImages(treeWith([imageCell('https://lh3.googleusercontent.com/r')]));
  const cell = out.regions[0].blocks[0].rows[0][0];
  assert.deepStrictEqual([cell.width, cell.height], [600, 1200]);
  const largest = ap.files().find((f) => f.path === cell.src);
  const meta = await sharp(largest.content).metadata();
  assert.deepStrictEqual([meta.width, meta.height], [600, 1200]);
});

test('an image narrower than the largest width also gets its own width, so it is never shown blurred', async () => {
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => png(675, 1200) });
  const out = await ap.resolveImages(treeWith([imageCell('https://lh3.googleusercontent.com/n')]));
  const cell = out.regions[0].blocks[0].rows[0][0];
  assert.match(cell.srcset, /-400\.webp 400w, .*-675\.webp 675w$/);
  assert.match(cell.src, /-675\.webp$/);
});

test('images: a page’s images download in parallel; warmed images are shared, never fetched twice', async () => {
  const bytes = await png(500, 300);
  let inFlight = 0;
  let most = 0;
  const fetched = [];
  const ap = createAssetPipeline({
    sharp,
    fetchBytes: async (source) => {
      fetched.push(source);
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight -= 1;
      return bytes;
    },
  });
  await ap.resolveImages(treeWith([imageCell('https://x/1'), imageCell('https://x/2'), imageCell('https://x/3')]));
  assert.ok(most > 1, 'downloads overlap');
  ap.warm([treeWith([imageCell('https://x/4')])]);
  await ap.resolveImages(treeWith([imageCell('https://x/4'), imageCell('https://x/1')]));
  assert.deepStrictEqual(fetched.sort(), ['https://x/1', 'https://x/2', 'https://x/3', 'https://x/4']);
});

test('an image whose original address refuses it is taken from the copy Docs keeps', async () => {
  const big = await png(800, 400);
  const asked = [];
  const ap = createAssetPipeline({
    sharp,
    fetchBytes: async (source) => {
      asked.push(source);
      if (source === 'https://x/original') throw new Error('HTTP 403');
      return big;
    },
  });
  const out = await ap.resolveImages(treeWith([{ kind: 'image', src: 'https://x/copy', sourceUri: 'https://x/original', alt: 'a' }]));
  assert.deepStrictEqual(asked, ['https://x/original', 'https://x/copy']);
  assert.match(out.regions[0].blocks[0].rows[0][0].src, /^\/assets\/img\//);
  assert.deepStrictEqual(ap.warnings(), []);
});

test('encodes at quality 72 with the slower, smaller compression: the main image is what a phone waits for', async () => {
  const seen = [];
  const spy = (input) => {
    const s = sharp(input);
    const toFormat = s.toFormat.bind(s);
    s.toFormat = (format, options) => { seen.push({ format, ...options }); return toFormat(format, options); };
    return s;
  };
  const ap = createAssetPipeline({ sharp: spy, fetchBytes: async () => png(900, 600) });
  await ap.resolveImages(treeWith([imageCell('https://lh3.googleusercontent.com/q')]));
  assert.ok(seen.length > 0);
  assert.ok(seen.every((o) => o.format === 'webp' && o.quality === 72 && o.effort === 6), JSON.stringify(seen));
});

test('a vector image asked at a width is drawn at that width; a bitmap is never enlarged', async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="#123"/></svg>');
  const ap = createAssetPipeline({ sharp, fetchBytes: async (src) => (src.endsWith('.svg') ? svg : png(100, 100)) });
  const logo = await ap.processImage(imageCell('https://x/logo.svg'), { width: 512 });
  assert.match(logo.src, /-512\.webp$/);
  const drawn = ap.files().find((f) => f.path === logo.src);
  assert.strictEqual((await sharp(drawn.content).metadata()).width, 512);
  assert.match((await ap.processImage(imageCell('https://x/logo.svg'))).src, /-100\.webp$/, 'the page keeps its own size');
  assert.match((await ap.processImage(imageCell('https://x/logo.png'), { width: 512 })).src, /-100\.webp$/);
});

test('a share image is one 1200x630 JPEG cut from the middle, which every link preview reads', async () => {
  const ap = createAssetPipeline({ sharp, fetchBytes: async () => png(1600, 1000) });
  const shared = await ap.processImage(imageCell('https://x/og'), { share: true });

  assert.match(shared.src, /^\/assets\/img\/[0-9a-f]{12}-share\.jpg$/);
  assert.deepStrictEqual([shared.width, shared.height], [1200, 630]);
  const [file] = ap.files();
  const meta = await sharp(file.content).metadata();
  assert.deepStrictEqual([meta.format, meta.width, meta.height], ['jpeg', 1200, 630]);
});
