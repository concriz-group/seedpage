'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { fontMetrics, axesOf } = require('./font-metrics');

const themeFont = (rel) => fs.readFileSync(path.join(__dirname, '..', 'themes', rel));

// a TrueType file with only the tables fontMetrics reads: every glyph 500 units wide
function sfnt({ unitsPerEm = 1000, ascent = 900, descent = -300, lineGap = 50, os2 = null } = {}) {
  const head = Buffer.alloc(54);
  head.writeUInt16BE(unitsPerEm, 18);
  const hhea = Buffer.alloc(36);
  hhea.writeInt16BE(ascent, 4);
  hhea.writeInt16BE(descent, 6);
  hhea.writeInt16BE(lineGap, 8);
  hhea.writeUInt16BE(2, 34);
  const hmtx = Buffer.alloc(8);
  hmtx.writeUInt16BE(0, 0);
  hmtx.writeUInt16BE(500, 4);
  // cmap format 4: space to z on glyph 1, then the closing segment
  const sub = Buffer.alloc(32);
  sub.writeUInt16BE(4, 0);
  sub.writeUInt16BE(32, 2);
  sub.writeUInt16BE(4, 6);
  sub.writeUInt16BE(0x7a, 14);
  sub.writeUInt16BE(0xffff, 16);
  sub.writeUInt16BE(0x20, 20);
  sub.writeUInt16BE(0xffff, 22);
  sub.writeInt16BE(1 - 0x20, 24);
  sub.writeInt16BE(1, 26);
  const cmap = Buffer.concat([Buffer.from([0, 0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 12]), sub]);
  const tables = { cmap, head, hhea, hmtx, ...(os2 ? { 'OS/2': os2 } : {}) };
  const tags = Object.keys(tables);
  const dir = Buffer.alloc(12 + tags.length * 16);
  dir.writeUInt16BE(tags.length, 4);
  let offset = dir.length;
  tags.forEach((tag, i) => {
    dir.write(tag, 12 + i * 16, 'latin1');
    dir.writeUInt32BE(offset, 12 + i * 16 + 8);
    dir.writeUInt32BE(tables[tag].length, 12 + i * 16 + 12);
    offset += tables[tag].length;
  });
  return Buffer.concat([dir, ...tags.map((t) => tables[t])]);
}

test('fontMetrics: a WOFF2 theme font, its line metrics and its average letter width', () => {
  assert.deepStrictEqual(fontMetrics(themeFont('launch/fonts/inter-latin-variable.woff2')), { unitsPerEm: 2048, ascent: 1984, descent: -494, lineGap: 0, xWidthAvg: 970, capWidthAvg: 1353, serif: false });
  assert.strictEqual(fontMetrics(themeFont('journal/fonts/source-serif-4-latin-variable-normal.woff2')).serif, true);
});

test('fontMetrics: a TrueType file; a serif known from its classification', () => {
  assert.deepStrictEqual(fontMetrics(sfnt()), { unitsPerEm: 1000, ascent: 900, descent: -300, lineGap: 50, xWidthAvg: 500, capWidthAvg: 500, serif: false });
  const os2 = Buffer.alloc(78);
  os2.writeInt16BE(1 << 8, 30);
  assert.strictEqual(fontMetrics(sfnt({ os2 })).serif, true, 'IBM class 1, old-style serif');
  os2[32] = 2;
  os2[33] = 11;
  assert.strictEqual(fontMetrics(sfnt({ os2 })).serif, false, 'PANOSE: a sans serif style');
});

test('fontMetrics: a file without the tables it needs is refused', () => {
  assert.throws(() => fontMetrics(Buffer.alloc(12)), /missing tables/);
});

test('fontMetrics: a variable font\'s letter widths at the axis values asked, its default for the others', () => {
  const inter = themeFont('launch/fonts/inter-latin-variable.woff2');
  const fraunces = themeFont('serene/fonts/fraunces-latin-variable-normal.woff2');
  assert.strictEqual(fontMetrics(inter).xWidthAvg, fontMetrics(inter, { wght: 400 }).xWidthAvg);
  assert.ok(fontMetrics(inter, { wght: 700 }).xWidthAvg > fontMetrics(inter).xWidthAvg);
  assert.ok(fontMetrics(inter, { wght: 100 }).xWidthAvg < fontMetrics(inter).xWidthAvg);
  // Fraunces' default is its black weight at the smallest optical size, far wider than its text
  assert.deepStrictEqual([fontMetrics(fraunces).xWidthAvg, fontMetrics(fraunces, { wght: 400, opsz: 40 }).xWidthAvg], [1020, 901]);
  assert.strictEqual(fontMetrics(fraunces, { wght: 9999, opsz: 1 }).xWidthAvg, fontMetrics(fraunces, { wght: 900, opsz: 9 }).xWidthAvg);
});

test('axesOf: a variable font\'s axes with their ranges and defaults', () => {
  const fraunces = themeFont('serene/fonts/fraunces-latin-variable-normal.woff2');
  const { fvar } = require('./font-metrics').tablesOf(fraunces);
  assert.deepStrictEqual(axesOf(fvar.data), [{ tag: 'opsz', min: 9, value: 9, max: 144 }, { tag: 'wght', min: 100, value: 900, max: 900 }]);
});
