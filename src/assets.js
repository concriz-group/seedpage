'use strict';

/**
 * Doc images arrive as Google `contentUri`s (lh3.googleusercontent.com), which
 * expire, so none may survive in the published HTML. They are downloaded,
 * resized and republished on the site's own domain.
 *
 * The file name is the content hash, which gives deduplication (the same logo
 * on 40 pages is one file), immutable CDN caching and stable names across builds.
 */

const crypto = require('crypto');
const { fileIdFromUrl } = require('./doc-content');
const { createLimiter } = require('./map-limit');

const DOWNLOADS_AT_ONCE = 8;

/** The image cells of a tree's blocks, fragments included. */
function imageCellsOf(tree) {
  const cells = [];
  const walk = (block) => {
    if (block.resolved?.blocks) block.resolved.blocks.forEach(walk);
    for (const row of block.rows || []) for (const cell of row) if (cell?.kind === 'image') cells.push(cell);
  };
  for (const region of tree.regions || []) region.blocks.forEach(walk);
  return cells;
}

const DEFAULT_WIDTHS = [400, 800, 1600];
// the size and format every link preview (Facebook, LinkedIn, X, chat apps) reads
const SHARE = { width: 1200, height: 630, format: 'jpeg', ext: 'jpg', quality: 82 };

function hashBytes(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
}

/**
 * createAssetPipeline({
 *   fetchBytes,   // async (urlOrFileId, cell) -> Buffer
 *   sharp,        // injected so tests control it
 *   widths, format, prefix
 * })
 */
function createAssetPipeline({
  fetchBytes,
  sharp,
  widths = DEFAULT_WIDTHS,
  format = 'webp',
  quality = 72,
  prefix = '/assets/img',
} = {}) {
  const bySource = new Map();
  const reads = new Map();
  const emitted = new Map();
  const warnings = [];
  const limit = createLimiter(DOWNLOADS_AT_ONCE);

  /**
   * The published image of a cell. Each source is downloaded once: callers asking
   * for it meanwhile share the same work, so pages can warm images up in advance.
   */
  function processImage(cell, { width, share = false } = {}) {
    const source = cell.sourceUri || cell.src;
    if (!source) return Promise.resolve(null);
    const key = share ? `${source} share` : width ? `${source} ${width}` : source;
    if (!bySource.has(key)) bySource.set(key, limit(() => (share ? loadShare(cell, source) : load(cell, source, width))));
    return bySource.get(key);
  }


  // the downloaded bytes and their upright size, or null with a warning recorded
  function read(cell, source) {
    if (!reads.has(source)) reads.set(source, download(cell, source));
    return reads.get(source);
  }

  async function download(cell, source) {
    let bytes;
    try {
      bytes = await fetchBytes(source, cell);
    } catch (err) {
      // the address an image was pasted from may refuse it; the copy Docs keeps (contentUri) still has it
      const copy = cell.src && cell.src !== source ? cell.src : null;
      bytes = copy ? await fetchBytes(copy, cell).catch(() => null) : null;
      if (!bytes) {
        warnings.push({ code: 'image_download_failed', source, message: err.message });
        return null;
      }
    }
    if (!bytes || !bytes.length) {
      warnings.push({ code: 'empty_image', source });
      return null;
    }

    try {
      return { bytes, meta: upright(await sharp(bytes).metadata()) };
    } catch (err) {
      warnings.push({ code: 'invalid_image', source, message: err.message });
      return null;
    }
  }

  // one picture cut to the share size from its middle
  async function loadShare(cell, source) {
    const image = await read(cell, source);
    if (!image) return null;
    const hash = hashBytes(image.bytes);
    const path = `${prefix}/${hash}-share.${SHARE.ext}`;
    if (!emitted.has(path)) {
      const density = image.meta.format === 'svg' ? { density: Math.ceil((72 * SHARE.width) / image.meta.width) } : {};
      const out = await sharp(image.bytes, density)
        .rotate()
        .resize({ width: SHARE.width, height: SHARE.height, fit: 'cover' })
        .flatten({ background: '#ffffff' })
        .toFormat(SHARE.format, { quality: SHARE.quality, mozjpeg: true })
        .toBuffer();
      emitted.set(path, { path, content: out, binary: true });
    }
    return { src: path, width: SHARE.width, height: SHARE.height, hash };
  }

  // width: a vector drawn at that width alone; a bitmap is published as always, never enlarged
  async function load(cell, source, width) {
    const image = await read(cell, source);
    if (!image) return null;
    const { bytes, meta } = image;
    const hash = hashBytes(bytes);
    // never upscale: variants larger than the original only add weight
    const vector = meta.format === 'svg';
    const targets = widths.filter((w) => w <= meta.width);
    if (meta.width < Math.max(...widths) && !targets.includes(meta.width)) targets.push(meta.width);
    if (width && vector) targets.splice(0, targets.length, width);

    const variants = [];
    for (const w of targets) {
      const path = `${prefix}/${hash}-${w}.${format}`;
      if (!emitted.has(path)) {
        // a vector is drawn at the density of its width, sharp at any size
        const out = await sharp(bytes, vector && w > meta.width ? { density: Math.ceil((72 * w) / meta.width) } : {})
          .rotate()
          .resize({ width: w, withoutEnlargement: true })
          .toFormat(format, { quality, effort: 6 })
          .toBuffer();
        emitted.set(path, { path, content: out, binary: true });
      }
      variants.push({ path, width: w });
    }

    const largest = variants[variants.length - 1];
    const result = {
      src: largest.path,
      srcset: variants.map((v) => `${v.path} ${v.width}w`).join(', '),
      sizes: '(max-width: 800px) 100vw, 800px',
      width: meta.width,
      height: meta.height,
      hash,
    };
    return result;
  }

  /** Starts downloading the images of trees about to be built; does not wait. */
  function warm(trees) {
    for (const tree of trees) for (const cell of imageCellsOf(tree)) processImage(cell);
  }

  /** Replaces the tree's image cells with their published versions. */
  async function resolveImages(tree) {
    const treeWarnings = [...(tree.warnings || [])];
    // every image of the page at once; the pass below then finds them ready
    await Promise.all(imageCellsOf(tree).map(processImage));

    const doCell = async (cell) => {
      if (cell?.kind !== 'image') return cell;
      const res = await processImage(cell);
      if (!res) return cell; // keep the original; the warning is already recorded
      return { ...cell, ...res, original: cell.src };
    };

    const doBlock = async (block) => {
      if (block.resolved?.blocks) {
        const inner = [];
        for (const b of block.resolved.blocks) inner.push(await doBlock(b));
        return { ...block, resolved: { ...block.resolved, blocks: inner } };
      }
      if (!block.rows) return block;
      const rows = [];
      for (const row of block.rows) {
        const cells = [];
        for (const cell of row) cells.push(await doCell(cell));
        rows.push(cells);
      }
      return { ...block, rows };
    };

    const regions = [];
    for (const region of tree.regions || []) {
      const blocks = [];
      for (const b of region.blocks) blocks.push(await doBlock(b));
      regions.push({ ...region, blocks });
    }

    return { ...tree, regions, warnings: treeWarnings };
  }

  return {
    processImage,
    resolveImages,
    warm,
    files: () => [...emitted.values()],
    warnings: () => warnings,
    stats: () => ({ sources: bySource.size, files: emitted.size }),
  };
}

/** EXIF orientations 5 to 8 turn the picture a quarter: width and height swap. */
const upright = (meta) => (meta.orientation >= 5 ? { ...meta, width: meta.height, height: meta.width } : meta);

/** Fetches bytes: Google contentUri over HTTPS, Drive fileId through the adapter. */
const DOC_IMAGE = /^https:\/\/(docs\.google\.com\/docs-images-rt\/|[a-z0-9-]+\.googleusercontent\.com\/)/;

function createFetchBytes({ drive, httpGet = defaultHttpGet, byId = {} }) {
  return async (source) => {
    const driveId = fileIdFromUrl(source);
    if (driveId && byId[driveId]) return drive.getFileBytes(driveId);
    // a Doc's image addresses open only for the account that read it
    if (drive.getImageBytes && DOC_IMAGE.test(source)) return drive.getImageBytes(source);
    return httpGet(source);
  };
}

async function defaultHttpGet(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

module.exports = { createAssetPipeline, createFetchBytes, hashBytes, DEFAULT_WIDTHS, DOC_IMAGE, SHARE_SIZE: { width: SHARE.width, height: SHARE.height } };
