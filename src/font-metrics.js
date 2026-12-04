'use strict';

/**
 * The vertical metrics and average letter width of a font file (.woff2, .ttf or .otf),
 * read from its own tables: what a fallback font needs to take the same room.
 */

const zlib = require('zlib');

// WOFF2's known table tags, by the index its directory gives them
const KNOWN_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

// how often each character comes up in running text: the average width is weighted by them
const FREQUENCIES = { a: 0.0668, b: 0.0122, c: 0.0228, d: 0.0348, e: 0.1039, f: 0.0182, g: 0.0165, h: 0.0499, i: 0.057, j: 0.0013, k: 0.0063, l: 0.0329, m: 0.0197, n: 0.0552, o: 0.0614, p: 0.0158, q: 0.0008, r: 0.049, s: 0.0518, t: 0.0741, u: 0.0226, v: 0.008, w: 0.0193, x: 0.0012, y: 0.0162, z: 0.0006, ' ': 0.1818 };
// the capital letters, as often as their small letters come up among letters
const CAPITALS = Object.fromEntries(Object.entries(FREQUENCIES).filter(([ch]) => ch !== ' ').map(([ch, weight]) => [ch.toUpperCase(), weight / (1 - FREQUENCIES[' '])]));

function base128(buf, at) {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const byte = buf[at.offset++];
    value = value * 128 + (byte & 0x7f);
    if (!(byte & 0x80)) return value;
  }
  throw new Error('font: bad UIntBase128');
}

/** The tables of a WOFF2 file, decompressed (a transformed glyf or loca is left out). */
function woff2Tables(buf) {
  const count = buf.readUInt16BE(12);
  const compressedLength = buf.readUInt32BE(20);
  const at = { offset: 48 };
  const entries = [];
  for (let i = 0; i < count; i++) {
    const flags = buf[at.offset++];
    let tag = KNOWN_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 63) {
      tag = buf.toString('latin1', at.offset, at.offset + 4);
      at.offset += 4;
    }
    const version = flags >> 6;
    const length = base128(buf, at);
    const nullTransform = ['glyf', 'loca'].includes(tag) ? version === 3 : version === 0;
    entries.push({ tag, length: nullTransform ? length : base128(buf, at), transformed: !nullTransform });
  }
  const data = zlib.brotliDecompressSync(buf.subarray(at.offset, at.offset + compressedLength));
  const tables = {};
  let offset = 0;
  for (const e of entries) {
    tables[e.tag] = { data: data.subarray(offset, offset + e.length), transformed: e.transformed };
    offset += e.length;
  }
  return tables;
}

function sfntTables(buf) {
  const tables = {};
  for (let i = 0; i < buf.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    const offset = buf.readUInt32BE(at + 8);
    tables[buf.toString('latin1', at, at + 4)] = { data: buf.subarray(offset, offset + buf.readUInt32BE(at + 12)), transformed: false };
  }
  return tables;
}

/** glyphOf(cmap)(codePoint) -> glyph id, from a format 4 or 12 Unicode subtable */
function glyphLookup(cmap) {
  const subtables = [];
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const at = 4 + i * 8;
    const platform = cmap.readUInt16BE(at);
    const encoding = cmap.readUInt16BE(at + 2);
    if (platform === 0 || (platform === 3 && [1, 10].includes(encoding))) subtables.push(cmap.subarray(cmap.readUInt32BE(at + 4)));
  }
  const table = subtables.find((t) => t.readUInt16BE(0) === 12) || subtables.find((t) => t.readUInt16BE(0) === 4);
  if (!table) throw new Error('font: no Unicode cmap');
  if (table.readUInt16BE(0) === 12) {
    return (code) => {
      for (let i = 0; i < table.readUInt32BE(12); i++) {
        const at = 16 + i * 12;
        if (code >= table.readUInt32BE(at) && code <= table.readUInt32BE(at + 4)) return table.readUInt32BE(at + 8) + code - table.readUInt32BE(at);
      }
      return 0;
    };
  }
  const segments = table.readUInt16BE(6) / 2;
  return (code) => {
    for (let i = 0; i < segments; i++) {
      const end = table.readUInt16BE(14 + i * 2);
      if (code > end) continue;
      const start = table.readUInt16BE(16 + segments * 2 + i * 2);
      if (code < start) return 0;
      const delta = table.readInt16BE(16 + segments * 4 + i * 2);
      const rangeAt = 16 + segments * 6 + i * 2;
      const range = table.readUInt16BE(rangeAt);
      if (!range) return (code + delta) & 0xffff;
      const glyph = table.readUInt16BE(rangeAt + range + (code - start) * 2);
      return glyph ? (glyph + delta) & 0xffff : 0;
    }
    return 0;
  };
}

// a serif in the OS/2 classification (PANOSE serif style, else the IBM family class)
function isSerif(os2) {
  if (!os2 || os2.length < 43) return false;
  const [familyType, serifStyle] = [os2[32], os2[33]];
  if (familyType === 2 && serifStyle >= 2) return serifStyle <= 10;
  const familyClass = os2.readInt16BE(30) >> 8;
  return familyClass >= 1 && familyClass <= 7;
}

/** tablesOf(bytes) -> { tag: { data, transformed } }: a WOFF2 or TrueType/OpenType file's tables */
function tablesOf(bytes) {
  const buf = Buffer.from(bytes);
  return buf.toString('latin1', 0, 4) === 'wOF2' ? woff2Tables(buf) : sfntTables(buf);
}

const f2dot14 = (buf, at) => buf.readInt16BE(at) / 16384;

/** axesOf(fvar) -> [{ tag, min, value, max }]: a variable font's axes, value its default */
function axesOf(fvar) {
  const at = fvar.readUInt16BE(4);
  const size = fvar.readUInt16BE(10);
  return Array.from({ length: fvar.readUInt16BE(8) }, (_, i) => {
    const a = at + i * size;
    return { tag: fvar.toString('latin1', a, a + 4), min: fvar.readInt32BE(a + 4) / 65536, value: fvar.readInt32BE(a + 8) / 65536, max: fvar.readInt32BE(a + 12) / 65536 };
  });
}

/** normalized(axes, wanted, avar) -> each axis's coordinate from -1 to 1 at the wanted values (others at their default) */
function normalized(axes, wanted, avar) {
  const coords = axes.map(({ tag, min, value, max }) => {
    const v = Math.min(max, Math.max(min, wanted[tag] ?? value));
    return v < value ? (v - value) / (value - min) : v > value ? (v - value) / (max - value) : 0;
  });
  if (!avar) return coords;
  let at = 8;
  return coords.map((c) => {
    const pairs = Array.from({ length: avar.readUInt16BE(at) }, (_, i) => [f2dot14(avar, at + 2 + i * 4), f2dot14(avar, at + 4 + i * 4)]);
    at += 2 + pairs.length * 4;
    const upper = pairs.findIndex(([from]) => from >= c);
    if (upper <= 0) return upper === 0 ? pairs[0][1] : c;
    const [[x0, y0], [x1, y1]] = [pairs[upper - 1], pairs[upper]];
    return y0 + ((c - x0) / (x1 - x0)) * (y1 - y0);
  });
}

// how much one region of the variation space applies at the coordinates
function regionScalar(axes) {
  return axes.reduce((scalar, { start, peak, end, coord }) => {
    if (!scalar || peak === 0 || coord === peak || start > peak || peak > end || (start < 0 && end > 0)) return scalar;
    if (coord <= start || coord >= end) return 0;
    return scalar * (coord < peak ? (coord - start) / (peak - start) : (end - coord) / (end - peak));
  }, 1);
}

/** advanceDelta(hvar, coords) -> (glyph) -> how much its advance width changes at those coordinates */
function advanceDelta(hvar, coords) {
  const store = hvar.readUInt32BE(4);
  const mapAt = hvar.readUInt32BE(8);
  const regionsAt = store + hvar.readUInt32BE(store + 2);
  const axisCount = hvar.readUInt16BE(regionsAt);
  const scalars = Array.from({ length: hvar.readUInt16BE(regionsAt + 2) }, (_, r) => regionScalar(coords.map((coord, a) => {
    const at = regionsAt + 4 + (r * axisCount + a) * 6;
    return { start: f2dot14(hvar, at), peak: f2dot14(hvar, at + 2), end: f2dot14(hvar, at + 4), coord };
  })));
  const indexOf = (glyph) => {
    if (!mapAt) return [0, glyph];
    const format = hvar[mapAt];
    const entry = hvar[mapAt + 1];
    const count = format === 1 ? hvar.readUInt32BE(mapAt + 2) : hvar.readUInt16BE(mapAt + 2);
    const size = ((entry >> 4) & 3) + 1;
    const at = mapAt + (format === 1 ? 6 : 4) + Math.min(glyph, count - 1) * size;
    const value = hvar.readUIntBE(at, size);
    const innerBits = (entry & 0xf) + 1;
    return [value >> innerBits, value & ((1 << innerBits) - 1)];
  };
  return (glyph) => {
    const [outer, inner] = indexOf(glyph);
    const data = store + hvar.readUInt32BE(store + 8 + outer * 4);
    const words = hvar.readUInt16BE(data + 2);
    const long = words & 0x8000;
    const wordCount = words & 0x7fff;
    const regions = Array.from({ length: hvar.readUInt16BE(data + 4) }, (_, i) => hvar.readUInt16BE(data + 6 + i * 2));
    const [big, small] = long ? [4, 2] : [2, 1];
    let at = data + 6 + regions.length * 2 + inner * (wordCount * big + (regions.length - wordCount) * small);
    return regions.reduce((sum, region, i) => {
      const size = i < wordCount ? big : small;
      const delta = hvar.readIntBE(at, size);
      at += size;
      return sum + delta * scalars[region];
    }, 0);
  };
}

/**
 * fontMetrics(bytes, axes) -> { unitsPerEm, ascent, descent, lineGap, xWidthAvg, capWidthAvg, serif }: average
 * widths of running text (small letters and spaces) and of capital letters; a variable
 * font's letter widths at the given axis values ({ wght: 400 }), its default for any other axis
 */
function fontMetrics(bytes, wanted = {}) {
  const tables = tablesOf(bytes);
  const { head, hhea, hmtx, cmap } = Object.fromEntries(['head', 'hhea', 'hmtx', 'cmap'].map((t) => [t, tables[t]?.data]));
  if (!head || !hhea || !hmtx || !cmap) throw new Error('font: missing tables');
  const metricsCount = hhea.readUInt16BE(34);
  // a transformed hmtx starts with a flags byte, its advance widths follow as in the plain table
  const widthAt = tables.hmtx.transformed ? (i) => hmtx.readUInt16BE(1 + i * 2) : (i) => hmtx.readUInt16BE(i * 4);
  const fvar = tables.fvar?.data;
  const delta = fvar && tables.HVAR ? advanceDelta(tables.HVAR.data, normalized(axesOf(fvar), wanted, tables.avar?.data)) : () => 0;
  const advance = (glyph) => widthAt(Math.min(glyph, metricsCount - 1)) + delta(glyph);
  const glyphOf = glyphLookup(cmap);
  const average = (frequencies) => Math.round(Object.entries(frequencies).reduce((sum, [ch, weight]) => sum + advance(glyphOf(ch.codePointAt(0))) * weight, 0));
  return {
    unitsPerEm: head.readUInt16BE(18),
    ascent: hhea.readInt16BE(4),
    descent: hhea.readInt16BE(6),
    lineGap: hhea.readInt16BE(8),
    xWidthAvg: average(FREQUENCIES),
    capWidthAvg: average(CAPITALS),
    serif: isSerif(tables['OS/2']?.data),
  };
}

module.exports = { fontMetrics, tablesOf, axesOf };
