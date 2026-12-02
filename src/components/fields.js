'use strict';

/**
 * Rows of components written as `key | value` or as loose cells (teaser,
 * profile): keyed rows by name, every other cell in order.
 */

const { slugify } = require('../doc-content');

const blank = (cell) => !cell || cell.kind === 'empty';

/**
 * The key a `key | value` row names, or ''. Every row of a Docs table has the
 * table's width, so empty cells after the value do not count.
 */
function rowKey(row) {
  let width = row.length;
  while (width > 2 && blank(row[width - 1])) width -= 1;
  return width === 2 && row[0]?.kind !== 'image' ? slugify(row[0]?.text || '') : '';
}

/** splitRows(block, keys) -> { keyed: [[key, cell]], loose: [cell] } */
function splitRows(block, keys) {
  const keyed = [];
  const loose = [];
  for (const row of block.rows || []) {
    const key = rowKey(row);
    if (keys.has(key)) keyed.push([key, row[1]]);
    else loose.push(...row);
  }
  return { keyed, loose };
}

module.exports = { splitRows, rowKey };
