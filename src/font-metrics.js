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

/** fontMetrics(bytes) -> { unitsPerEm, ascent, descent, lineGap, xWidthAvg, serif } */
function fontMetrics(bytes) {
  const buf = Buffer.from(bytes);
  const signature = buf.toString('latin1', 0, 4);
  const tables = signature === 'wOF2' ? woff2Tables(buf) : sfntTables(buf);
  const { head, hhea, hmtx, cmap } = Object.fromEntries(['head', 'hhea', 'hmtx', 'cmap'].map((t) => [t, tables[t]?.data]));
  if (!head || !hhea || !hmtx || !cmap) throw new Error('font: missing tables');
  const metricsCount = hhea.readUInt16BE(34);
  // a transformed hmtx starts with a flags byte, its advance widths follow as in the plain table
  const widthAt = tables.hmtx.transformed ? (i) => hmtx.readUInt16BE(1 + i * 2) : (i) => hmtx.readUInt16BE(i * 4);
  const advance = (glyph) => widthAt(Math.min(glyph, metricsCount - 1));
  const glyphOf = glyphLookup(cmap);
  const xWidthAvg = Object.entries(FREQUENCIES).reduce((sum, [ch, weight]) => sum + advance(glyphOf(ch.codePointAt(0))) * weight, 0);
  return {
    unitsPerEm: head.readUInt16BE(18),
    ascent: hhea.readInt16BE(4),
    descent: hhea.readInt16BE(6),
    lineGap: hhea.readInt16BE(8),
    xWidthAvg: Math.round(xWidthAvg),
    serif: isSerif(tables['OS/2']?.data),
  };
}

module.exports = { fontMetrics };
